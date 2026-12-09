//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature96_invitation_revoke_dto.g.dart';

/// Feature96InvitationRevokeDto
///
/// Properties:
/// * [intentId] - Client intent id; revoke is idempotent by it
/// * [baseVersion] - Invitation version the actor saw (from the list); a changed invitation loses the compare-and-set
/// * [reasonClass]
@BuiltValue()
abstract class Feature96InvitationRevokeDto
    implements
        Built<
          Feature96InvitationRevokeDto,
          Feature96InvitationRevokeDtoBuilder
        > {
  /// Client intent id; revoke is idempotent by it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Invitation version the actor saw (from the list); a changed invitation loses the compare-and-set
  @BuiltValueField(wireName: r'base_version')
  String get baseVersion;

  @BuiltValueField(wireName: r'reason_class')
  Feature96InvitationRevokeDtoReasonClassEnum get reasonClass;
  // enum reasonClassEnum {  sent_in_error,  wrong_recipient,  wrong_role,  no_longer_required,  suspected_compromise,  };

  Feature96InvitationRevokeDto._();

  factory Feature96InvitationRevokeDto([
    void updates(Feature96InvitationRevokeDtoBuilder b),
  ]) = _$Feature96InvitationRevokeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(Feature96InvitationRevokeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<Feature96InvitationRevokeDto> get serializer =>
      _$Feature96InvitationRevokeDtoSerializer();
}

class _$Feature96InvitationRevokeDtoSerializer
    implements PrimitiveSerializer<Feature96InvitationRevokeDto> {
  @override
  final Iterable<Type> types = const [
    Feature96InvitationRevokeDto,
    _$Feature96InvitationRevokeDto,
  ];

  @override
  final String wireName = r'Feature96InvitationRevokeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    Feature96InvitationRevokeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(String),
    );
    yield r'reason_class';
    yield serializers.serialize(
      object.reasonClass,
      specifiedType: const FullType(
        Feature96InvitationRevokeDtoReasonClassEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    Feature96InvitationRevokeDto object, {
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
    required Feature96InvitationRevokeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.baseVersion = valueDes;
          break;
        case r'reason_class':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      Feature96InvitationRevokeDtoReasonClassEnum,
                    ),
                  )
                  as Feature96InvitationRevokeDtoReasonClassEnum;
          result.reasonClass = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  Feature96InvitationRevokeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = Feature96InvitationRevokeDtoBuilder();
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

class Feature96InvitationRevokeDtoReasonClassEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'sent_in_error')
  static const Feature96InvitationRevokeDtoReasonClassEnum sentInError =
      _$feature96InvitationRevokeDtoReasonClassEnum_sentInError;
  @BuiltValueEnumConst(wireName: r'wrong_recipient')
  static const Feature96InvitationRevokeDtoReasonClassEnum wrongRecipient =
      _$feature96InvitationRevokeDtoReasonClassEnum_wrongRecipient;
  @BuiltValueEnumConst(wireName: r'wrong_role')
  static const Feature96InvitationRevokeDtoReasonClassEnum wrongRole =
      _$feature96InvitationRevokeDtoReasonClassEnum_wrongRole;
  @BuiltValueEnumConst(wireName: r'no_longer_required')
  static const Feature96InvitationRevokeDtoReasonClassEnum noLongerRequired =
      _$feature96InvitationRevokeDtoReasonClassEnum_noLongerRequired;
  @BuiltValueEnumConst(wireName: r'suspected_compromise')
  static const Feature96InvitationRevokeDtoReasonClassEnum suspectedCompromise =
      _$feature96InvitationRevokeDtoReasonClassEnum_suspectedCompromise;

  static Serializer<Feature96InvitationRevokeDtoReasonClassEnum>
  get serializer => _$feature96InvitationRevokeDtoReasonClassEnumSerializer;

  const Feature96InvitationRevokeDtoReasonClassEnum._(String name)
    : super(name);

  static BuiltSet<Feature96InvitationRevokeDtoReasonClassEnum> get values =>
      _$feature96InvitationRevokeDtoReasonClassEnumValues;
  static Feature96InvitationRevokeDtoReasonClassEnum valueOf(String name) =>
      _$feature96InvitationRevokeDtoReasonClassEnumValueOf(name);
}
