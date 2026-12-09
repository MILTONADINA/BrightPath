//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'feature96_invitation_reissue_dto.g.dart';

/// Feature96InvitationReissueDto
///
/// Properties:
/// * [intentId] - Client intent id; re-issue is idempotent by it
/// * [baseVersion] - Invitation version the actor saw (from the list); a changed invitation loses the compare-and-set
/// * [reasonClass]
@BuiltValue()
abstract class Feature96InvitationReissueDto
    implements
        Built<
          Feature96InvitationReissueDto,
          Feature96InvitationReissueDtoBuilder
        > {
  /// Client intent id; re-issue is idempotent by it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Invitation version the actor saw (from the list); a changed invitation loses the compare-and-set
  @BuiltValueField(wireName: r'base_version')
  String get baseVersion;

  @BuiltValueField(wireName: r'reason_class')
  Feature96InvitationReissueDtoReasonClassEnum get reasonClass;
  // enum reasonClassEnum {  sent_in_error,  wrong_recipient,  wrong_role,  no_longer_required,  suspected_compromise,  };

  Feature96InvitationReissueDto._();

  factory Feature96InvitationReissueDto([
    void updates(Feature96InvitationReissueDtoBuilder b),
  ]) = _$Feature96InvitationReissueDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(Feature96InvitationReissueDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<Feature96InvitationReissueDto> get serializer =>
      _$Feature96InvitationReissueDtoSerializer();
}

class _$Feature96InvitationReissueDtoSerializer
    implements PrimitiveSerializer<Feature96InvitationReissueDto> {
  @override
  final Iterable<Type> types = const [
    Feature96InvitationReissueDto,
    _$Feature96InvitationReissueDto,
  ];

  @override
  final String wireName = r'Feature96InvitationReissueDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    Feature96InvitationReissueDto object, {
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
        Feature96InvitationReissueDtoReasonClassEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    Feature96InvitationReissueDto object, {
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
    required Feature96InvitationReissueDtoBuilder result,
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
                      Feature96InvitationReissueDtoReasonClassEnum,
                    ),
                  )
                  as Feature96InvitationReissueDtoReasonClassEnum;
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
  Feature96InvitationReissueDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = Feature96InvitationReissueDtoBuilder();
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

class Feature96InvitationReissueDtoReasonClassEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'sent_in_error')
  static const Feature96InvitationReissueDtoReasonClassEnum sentInError =
      _$feature96InvitationReissueDtoReasonClassEnum_sentInError;
  @BuiltValueEnumConst(wireName: r'wrong_recipient')
  static const Feature96InvitationReissueDtoReasonClassEnum wrongRecipient =
      _$feature96InvitationReissueDtoReasonClassEnum_wrongRecipient;
  @BuiltValueEnumConst(wireName: r'wrong_role')
  static const Feature96InvitationReissueDtoReasonClassEnum wrongRole =
      _$feature96InvitationReissueDtoReasonClassEnum_wrongRole;
  @BuiltValueEnumConst(wireName: r'no_longer_required')
  static const Feature96InvitationReissueDtoReasonClassEnum noLongerRequired =
      _$feature96InvitationReissueDtoReasonClassEnum_noLongerRequired;
  @BuiltValueEnumConst(wireName: r'suspected_compromise')
  static const Feature96InvitationReissueDtoReasonClassEnum
  suspectedCompromise =
      _$feature96InvitationReissueDtoReasonClassEnum_suspectedCompromise;

  static Serializer<Feature96InvitationReissueDtoReasonClassEnum>
  get serializer => _$feature96InvitationReissueDtoReasonClassEnumSerializer;

  const Feature96InvitationReissueDtoReasonClassEnum._(String name)
    : super(name);

  static BuiltSet<Feature96InvitationReissueDtoReasonClassEnum> get values =>
      _$feature96InvitationReissueDtoReasonClassEnumValues;
  static Feature96InvitationReissueDtoReasonClassEnum valueOf(String name) =>
      _$feature96InvitationReissueDtoReasonClassEnumValueOf(name);
}
