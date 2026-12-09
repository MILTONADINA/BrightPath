//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'share_support_action_dto.g.dart';

/// ShareSupportActionDto
///
/// Properties:
/// * [action] - Action the recipient may see; not copied from a note
/// * [recipientPrincipalId] - Recipient principal (a class teacher of the learner)
/// * [consentRef] - Reference to the recorded consent for this share
/// * [intentId] - Request intent
@BuiltValue()
abstract class ShareSupportActionDto
    implements Built<ShareSupportActionDto, ShareSupportActionDtoBuilder> {
  /// Action the recipient may see; not copied from a note
  @BuiltValueField(wireName: r'action')
  String get action;

  /// Recipient principal (a class teacher of the learner)
  @BuiltValueField(wireName: r'recipient_principal_id')
  String get recipientPrincipalId;

  /// Reference to the recorded consent for this share
  @BuiltValueField(wireName: r'consent_ref')
  String get consentRef;

  /// Request intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  ShareSupportActionDto._();

  factory ShareSupportActionDto([
    void updates(ShareSupportActionDtoBuilder b),
  ]) = _$ShareSupportActionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ShareSupportActionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ShareSupportActionDto> get serializer =>
      _$ShareSupportActionDtoSerializer();
}

class _$ShareSupportActionDtoSerializer
    implements PrimitiveSerializer<ShareSupportActionDto> {
  @override
  final Iterable<Type> types = const [
    ShareSupportActionDto,
    _$ShareSupportActionDto,
  ];

  @override
  final String wireName = r'ShareSupportActionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ShareSupportActionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'action';
    yield serializers.serialize(
      object.action,
      specifiedType: const FullType(String),
    );
    yield r'recipient_principal_id';
    yield serializers.serialize(
      object.recipientPrincipalId,
      specifiedType: const FullType(String),
    );
    yield r'consent_ref';
    yield serializers.serialize(
      object.consentRef,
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
    ShareSupportActionDto object, {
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
    required ShareSupportActionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'action':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.action = valueDes;
          break;
        case r'recipient_principal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientPrincipalId = valueDes;
          break;
        case r'consent_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.consentRef = valueDes;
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
  ShareSupportActionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ShareSupportActionDtoBuilder();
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
