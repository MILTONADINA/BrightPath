//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_policy_draft_dto.g.dart';

/// PublishPolicyDraftDto
///
/// Properties:
/// * [approvedByRef] - Reference to the competent authority decision approving the draft
/// * [intentId] - Publish intent
@BuiltValue()
abstract class PublishPolicyDraftDto
    implements Built<PublishPolicyDraftDto, PublishPolicyDraftDtoBuilder> {
  /// Reference to the competent authority decision approving the draft
  @BuiltValueField(wireName: r'approved_by_ref')
  String get approvedByRef;

  /// Publish intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  PublishPolicyDraftDto._();

  factory PublishPolicyDraftDto([
    void updates(PublishPolicyDraftDtoBuilder b),
  ]) = _$PublishPolicyDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishPolicyDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishPolicyDraftDto> get serializer =>
      _$PublishPolicyDraftDtoSerializer();
}

class _$PublishPolicyDraftDtoSerializer
    implements PrimitiveSerializer<PublishPolicyDraftDto> {
  @override
  final Iterable<Type> types = const [
    PublishPolicyDraftDto,
    _$PublishPolicyDraftDto,
  ];

  @override
  final String wireName = r'PublishPolicyDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishPolicyDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'approved_by_ref';
    yield serializers.serialize(
      object.approvedByRef,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishPolicyDraftDto object, {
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
    required PublishPolicyDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'approved_by_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.approvedByRef = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishPolicyDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishPolicyDraftDtoBuilder();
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
