//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_jc_handoff_notice_text_dto.g.dart';

/// AlumniJcHandoffNoticeTextDto
///
/// Properties:
/// * [version]
/// * [text]
/// * [externalIdentityBoundary]
/// * [dataBoundary]
/// * [employerAccessBoundary]
@BuiltValue()
abstract class AlumniJcHandoffNoticeTextDto
    implements
        Built<
          AlumniJcHandoffNoticeTextDto,
          AlumniJcHandoffNoticeTextDtoBuilder
        > {
  @BuiltValueField(wireName: r'version')
  String get version;

  @BuiltValueField(wireName: r'text')
  String get text;

  @BuiltValueField(wireName: r'external_identity_boundary')
  String get externalIdentityBoundary;

  @BuiltValueField(wireName: r'data_boundary')
  String get dataBoundary;

  @BuiltValueField(wireName: r'employer_access_boundary')
  String get employerAccessBoundary;

  AlumniJcHandoffNoticeTextDto._();

  factory AlumniJcHandoffNoticeTextDto([
    void updates(AlumniJcHandoffNoticeTextDtoBuilder b),
  ]) = _$AlumniJcHandoffNoticeTextDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJcHandoffNoticeTextDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJcHandoffNoticeTextDto> get serializer =>
      _$AlumniJcHandoffNoticeTextDtoSerializer();
}

class _$AlumniJcHandoffNoticeTextDtoSerializer
    implements PrimitiveSerializer<AlumniJcHandoffNoticeTextDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJcHandoffNoticeTextDto,
    _$AlumniJcHandoffNoticeTextDto,
  ];

  @override
  final String wireName = r'AlumniJcHandoffNoticeTextDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJcHandoffNoticeTextDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(String),
    );
    yield r'text';
    yield serializers.serialize(
      object.text,
      specifiedType: const FullType(String),
    );
    yield r'external_identity_boundary';
    yield serializers.serialize(
      object.externalIdentityBoundary,
      specifiedType: const FullType(String),
    );
    yield r'data_boundary';
    yield serializers.serialize(
      object.dataBoundary,
      specifiedType: const FullType(String),
    );
    yield r'employer_access_boundary';
    yield serializers.serialize(
      object.employerAccessBoundary,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJcHandoffNoticeTextDto object, {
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
    required AlumniJcHandoffNoticeTextDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.version = valueDes;
          break;
        case r'text':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.text = valueDes;
          break;
        case r'external_identity_boundary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.externalIdentityBoundary = valueDes;
          break;
        case r'data_boundary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.dataBoundary = valueDes;
          break;
        case r'employer_access_boundary':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.employerAccessBoundary = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniJcHandoffNoticeTextDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJcHandoffNoticeTextDtoBuilder();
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
