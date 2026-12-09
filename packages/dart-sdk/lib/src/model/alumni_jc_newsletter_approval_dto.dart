//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_jc_newsletter_approval_dto.g.dart';

/// AlumniJcNewsletterApprovalDto
///
/// Properties:
/// * [id]
/// * [status] - DRAFT or APPROVED
/// * [version]
/// * [queued] - Dispatches queued by this approval; null on a replay
@BuiltValue()
abstract class AlumniJcNewsletterApprovalDto
    implements
        Built<
          AlumniJcNewsletterApprovalDto,
          AlumniJcNewsletterApprovalDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// DRAFT or APPROVED
  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'version')
  num get version;

  /// Dispatches queued by this approval; null on a replay
  @BuiltValueField(wireName: r'queued')
  num? get queued;

  AlumniJcNewsletterApprovalDto._();

  factory AlumniJcNewsletterApprovalDto([
    void updates(AlumniJcNewsletterApprovalDtoBuilder b),
  ]) = _$AlumniJcNewsletterApprovalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniJcNewsletterApprovalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniJcNewsletterApprovalDto> get serializer =>
      _$AlumniJcNewsletterApprovalDtoSerializer();
}

class _$AlumniJcNewsletterApprovalDtoSerializer
    implements PrimitiveSerializer<AlumniJcNewsletterApprovalDto> {
  @override
  final Iterable<Type> types = const [
    AlumniJcNewsletterApprovalDto,
    _$AlumniJcNewsletterApprovalDto,
  ];

  @override
  final String wireName = r'AlumniJcNewsletterApprovalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniJcNewsletterApprovalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'queued';
    yield object.queued == null
        ? null
        : serializers.serialize(
            object.queued,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniJcNewsletterApprovalDto object, {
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
    required AlumniJcNewsletterApprovalDtoBuilder result,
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'queued':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.queued = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniJcNewsletterApprovalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniJcNewsletterApprovalDtoBuilder();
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
