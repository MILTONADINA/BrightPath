//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_disposal_approval_dto.g.dart';

/// AssetJourneyDisposalApprovalDto
///
/// Properties:
/// * [organizationId] - School-leaf organization id
/// * [intentId] - Stable intent id; a retry reuses it
/// * [decision]
@BuiltValue()
abstract class AssetJourneyDisposalApprovalDto
    implements
        Built<
          AssetJourneyDisposalApprovalDto,
          AssetJourneyDisposalApprovalDtoBuilder
        > {
  /// School-leaf organization id
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  /// Stable intent id; a retry reuses it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'decision')
  AssetJourneyDisposalApprovalDtoDecisionEnum get decision;
  // enum decisionEnum {  APPROVE,  REFUSE,  };

  AssetJourneyDisposalApprovalDto._();

  factory AssetJourneyDisposalApprovalDto([
    void updates(AssetJourneyDisposalApprovalDtoBuilder b),
  ]) = _$AssetJourneyDisposalApprovalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyDisposalApprovalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyDisposalApprovalDto> get serializer =>
      _$AssetJourneyDisposalApprovalDtoSerializer();
}

class _$AssetJourneyDisposalApprovalDtoSerializer
    implements PrimitiveSerializer<AssetJourneyDisposalApprovalDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyDisposalApprovalDto,
    _$AssetJourneyDisposalApprovalDto,
  ];

  @override
  final String wireName = r'AssetJourneyDisposalApprovalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyDisposalApprovalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organizationId';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(
        AssetJourneyDisposalApprovalDtoDecisionEnum,
      ),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyDisposalApprovalDto object, {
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
    required AssetJourneyDisposalApprovalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetJourneyDisposalApprovalDtoDecisionEnum,
                    ),
                  )
                  as AssetJourneyDisposalApprovalDtoDecisionEnum;
          result.decision = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyDisposalApprovalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyDisposalApprovalDtoBuilder();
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

class AssetJourneyDisposalApprovalDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPROVE')
  static const AssetJourneyDisposalApprovalDtoDecisionEnum APPROVE =
      _$assetJourneyDisposalApprovalDtoDecisionEnum_APPROVE;
  @BuiltValueEnumConst(wireName: r'REFUSE')
  static const AssetJourneyDisposalApprovalDtoDecisionEnum REFUSE =
      _$assetJourneyDisposalApprovalDtoDecisionEnum_REFUSE;

  static Serializer<AssetJourneyDisposalApprovalDtoDecisionEnum>
  get serializer => _$assetJourneyDisposalApprovalDtoDecisionEnumSerializer;

  const AssetJourneyDisposalApprovalDtoDecisionEnum._(String name)
    : super(name);

  static BuiltSet<AssetJourneyDisposalApprovalDtoDecisionEnum> get values =>
      _$assetJourneyDisposalApprovalDtoDecisionEnumValues;
  static AssetJourneyDisposalApprovalDtoDecisionEnum valueOf(String name) =>
      _$assetJourneyDisposalApprovalDtoDecisionEnumValueOf(name);
}
