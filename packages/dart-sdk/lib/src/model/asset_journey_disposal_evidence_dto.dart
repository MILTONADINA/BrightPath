//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_disposal_evidence_dto.g.dart';

/// AssetJourneyDisposalEvidenceDto
///
/// Properties:
/// * [organizationId] - School-leaf organization id
/// * [intentId] - Stable intent id; a retry reuses it
/// * [evidenceKind]
/// * [evidenceRef] - Typed evidence reference (OWNER-FILE-001)
/// * [accountingRef]
/// * [proceedsAmount]
/// * [proceedsCurrency]
@BuiltValue()
abstract class AssetJourneyDisposalEvidenceDto
    implements
        Built<
          AssetJourneyDisposalEvidenceDto,
          AssetJourneyDisposalEvidenceDtoBuilder
        > {
  /// School-leaf organization id
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  /// Stable intent id; a retry reuses it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'evidenceKind')
  AssetJourneyDisposalEvidenceDtoEvidenceKindEnum get evidenceKind;
  // enum evidenceKindEnum {  TRANSFER,  SALE,  DONATION,  DESTRUCTION,  };

  /// Typed evidence reference (OWNER-FILE-001)
  @BuiltValueField(wireName: r'evidenceRef')
  String get evidenceRef;

  @BuiltValueField(wireName: r'accountingRef')
  String get accountingRef;

  @BuiltValueField(wireName: r'proceedsAmount')
  String? get proceedsAmount;

  @BuiltValueField(wireName: r'proceedsCurrency')
  String? get proceedsCurrency;

  AssetJourneyDisposalEvidenceDto._();

  factory AssetJourneyDisposalEvidenceDto([
    void updates(AssetJourneyDisposalEvidenceDtoBuilder b),
  ]) = _$AssetJourneyDisposalEvidenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyDisposalEvidenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyDisposalEvidenceDto> get serializer =>
      _$AssetJourneyDisposalEvidenceDtoSerializer();
}

class _$AssetJourneyDisposalEvidenceDtoSerializer
    implements PrimitiveSerializer<AssetJourneyDisposalEvidenceDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyDisposalEvidenceDto,
    _$AssetJourneyDisposalEvidenceDto,
  ];

  @override
  final String wireName = r'AssetJourneyDisposalEvidenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyDisposalEvidenceDto object, {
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
    yield r'evidenceKind';
    yield serializers.serialize(
      object.evidenceKind,
      specifiedType: const FullType(
        AssetJourneyDisposalEvidenceDtoEvidenceKindEnum,
      ),
    );
    yield r'evidenceRef';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    yield r'accountingRef';
    yield serializers.serialize(
      object.accountingRef,
      specifiedType: const FullType(String),
    );
    if (object.proceedsAmount != null) {
      yield r'proceedsAmount';
      yield serializers.serialize(
        object.proceedsAmount,
        specifiedType: const FullType(String),
      );
    }
    if (object.proceedsCurrency != null) {
      yield r'proceedsCurrency';
      yield serializers.serialize(
        object.proceedsCurrency,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyDisposalEvidenceDto object, {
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
    required AssetJourneyDisposalEvidenceDtoBuilder result,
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
        case r'evidenceKind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetJourneyDisposalEvidenceDtoEvidenceKindEnum,
                    ),
                  )
                  as AssetJourneyDisposalEvidenceDtoEvidenceKindEnum;
          result.evidenceKind = valueDes;
          break;
        case r'evidenceRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceRef = valueDes;
          break;
        case r'accountingRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accountingRef = valueDes;
          break;
        case r'proceedsAmount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.proceedsAmount = valueDes;
          break;
        case r'proceedsCurrency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.proceedsCurrency = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyDisposalEvidenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyDisposalEvidenceDtoBuilder();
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

class AssetJourneyDisposalEvidenceDtoEvidenceKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'TRANSFER')
  static const AssetJourneyDisposalEvidenceDtoEvidenceKindEnum TRANSFER =
      _$assetJourneyDisposalEvidenceDtoEvidenceKindEnum_TRANSFER;
  @BuiltValueEnumConst(wireName: r'SALE')
  static const AssetJourneyDisposalEvidenceDtoEvidenceKindEnum SALE =
      _$assetJourneyDisposalEvidenceDtoEvidenceKindEnum_SALE;
  @BuiltValueEnumConst(wireName: r'DONATION')
  static const AssetJourneyDisposalEvidenceDtoEvidenceKindEnum DONATION =
      _$assetJourneyDisposalEvidenceDtoEvidenceKindEnum_DONATION;
  @BuiltValueEnumConst(wireName: r'DESTRUCTION')
  static const AssetJourneyDisposalEvidenceDtoEvidenceKindEnum DESTRUCTION =
      _$assetJourneyDisposalEvidenceDtoEvidenceKindEnum_DESTRUCTION;

  static Serializer<AssetJourneyDisposalEvidenceDtoEvidenceKindEnum>
  get serializer => _$assetJourneyDisposalEvidenceDtoEvidenceKindEnumSerializer;

  const AssetJourneyDisposalEvidenceDtoEvidenceKindEnum._(String name)
    : super(name);

  static BuiltSet<AssetJourneyDisposalEvidenceDtoEvidenceKindEnum> get values =>
      _$assetJourneyDisposalEvidenceDtoEvidenceKindEnumValues;
  static AssetJourneyDisposalEvidenceDtoEvidenceKindEnum valueOf(String name) =>
      _$assetJourneyDisposalEvidenceDtoEvidenceKindEnumValueOf(name);
}
