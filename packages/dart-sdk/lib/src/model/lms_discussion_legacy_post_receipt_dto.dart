//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_discussion_legacy_post_receipt_dto.g.dart';

/// LmsDiscussionLegacyPostReceiptDto
///
/// Properties:
/// * [transitionId]
/// * [operation]
/// * [objectKind]
/// * [objectId]
/// * [baseVersion]
/// * [resultVersion]
/// * [recordedAt]
@BuiltValue()
abstract class LmsDiscussionLegacyPostReceiptDto
    implements
        Built<
          LmsDiscussionLegacyPostReceiptDto,
          LmsDiscussionLegacyPostReceiptDtoBuilder
        > {
  @BuiltValueField(wireName: r'transition_id')
  String get transitionId;

  @BuiltValueField(wireName: r'operation')
  String get operation;

  @BuiltValueField(wireName: r'object_kind')
  String get objectKind;

  @BuiltValueField(wireName: r'object_id')
  String get objectId;

  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'result_version')
  num get resultVersion;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  LmsDiscussionLegacyPostReceiptDto._();

  factory LmsDiscussionLegacyPostReceiptDto([
    void updates(LmsDiscussionLegacyPostReceiptDtoBuilder b),
  ]) = _$LmsDiscussionLegacyPostReceiptDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsDiscussionLegacyPostReceiptDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsDiscussionLegacyPostReceiptDto> get serializer =>
      _$LmsDiscussionLegacyPostReceiptDtoSerializer();
}

class _$LmsDiscussionLegacyPostReceiptDtoSerializer
    implements PrimitiveSerializer<LmsDiscussionLegacyPostReceiptDto> {
  @override
  final Iterable<Type> types = const [
    LmsDiscussionLegacyPostReceiptDto,
    _$LmsDiscussionLegacyPostReceiptDto,
  ];

  @override
  final String wireName = r'LmsDiscussionLegacyPostReceiptDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsDiscussionLegacyPostReceiptDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'transition_id';
    yield serializers.serialize(
      object.transitionId,
      specifiedType: const FullType(String),
    );
    yield r'operation';
    yield serializers.serialize(
      object.operation,
      specifiedType: const FullType(String),
    );
    yield r'object_kind';
    yield serializers.serialize(
      object.objectKind,
      specifiedType: const FullType(String),
    );
    yield r'object_id';
    yield serializers.serialize(
      object.objectId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'result_version';
    yield serializers.serialize(
      object.resultVersion,
      specifiedType: const FullType(num),
    );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsDiscussionLegacyPostReceiptDto object, {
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
    required LmsDiscussionLegacyPostReceiptDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'transition_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.transitionId = valueDes;
          break;
        case r'operation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operation = valueDes;
          break;
        case r'object_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.objectKind = valueDes;
          break;
        case r'object_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.objectId = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'result_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.resultVersion = valueDes;
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsDiscussionLegacyPostReceiptDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsDiscussionLegacyPostReceiptDtoBuilder();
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
