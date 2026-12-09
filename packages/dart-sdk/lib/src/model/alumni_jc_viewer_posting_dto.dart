//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_jc_viewer_posting_dto.g.dart';

/// AlumniJcViewerPostingDto
///
/// Properties:
/// * [id]
/// * [title]
/// * [company]
/// * [description]
/// * [expiresAt]
/// * [disclaimer]
/// * [abuseReportRoute]
@BuiltValue()
abstract class AlumniJcViewerPostingDto
    implements
        Built<AlumniJcViewerPostingDto, AlumniJcViewerPostingDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'company')
  String get company;

  @BuiltValueField(wireName: r'description')
  String get description;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'disclaimer')
  String get disclaimer;

  @BuiltValueField(wireName: r'abuse_report_route')
  String get abuseReportRoute;

  AlumniJcViewerPostingDto._();

  factory AlumniJcViewerPostingDto([
    void updates(AlumniJcViewerPostingDtoBuilder b),
  ]) = _$AlumniJcViewerPostingDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJcViewerPostingDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJcViewerPostingDto> get serializer =>
      _$AlumniJcViewerPostingDtoSerializer();
}

class _$AlumniJcViewerPostingDtoSerializer
    implements PrimitiveSerializer<AlumniJcViewerPostingDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJcViewerPostingDto,
    _$AlumniJcViewerPostingDto,
  ];

  @override
  final String wireName = r'AlumniJcViewerPostingDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJcViewerPostingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'company';
    yield serializers.serialize(
      object.company,
      specifiedType: const FullType(String),
    );
    yield r'description';
    yield serializers.serialize(
      object.description,
      specifiedType: const FullType(String),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'disclaimer';
    yield serializers.serialize(
      object.disclaimer,
      specifiedType: const FullType(String),
    );
    yield r'abuse_report_route';
    yield serializers.serialize(
      object.abuseReportRoute,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJcViewerPostingDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AlumniJcViewerPostingDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'company':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.company = valueDes;
          break;
        case r'description':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.description = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'disclaimer':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.disclaimer = valueDes;
          break;
        case r'abuse_report_route':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.abuseReportRoute = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniJcViewerPostingDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJcViewerPostingDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
