//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_journey_disposal_review_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_disposal_request_dto.g.dart';

/// AssetJourneyDisposalRequestDto
///
/// Properties:
/// * [organizationId] - School-leaf organization id
/// * [intentId] - Stable intent id; a retry reuses it
/// * [assetId]
/// * [method]
/// * [reason]
/// * [review]
/// * [baseCustodyVersion]
@BuiltValue()
abstract class AssetJourneyDisposalRequestDto
    implements
        Built<
          AssetJourneyDisposalRequestDto,
          AssetJourneyDisposalRequestDtoBuilder
        > {
  /// School-leaf organization id
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  /// Stable intent id; a retry reuses it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'assetId')
  String get assetId;

  @BuiltValueField(wireName: r'method')
  AssetJourneyDisposalRequestDtoMethodEnum get method;
  // enum methodEnum {  TRANSFER,  SALE,  DONATION,  DESTRUCTION,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'review')
  AssetJourneyDisposalReviewDto get review;

  @BuiltValueField(wireName: r'baseCustodyVersion')
  num get baseCustodyVersion;

  AssetJourneyDisposalRequestDto._();

  factory AssetJourneyDisposalRequestDto([
    void updates(AssetJourneyDisposalRequestDtoBuilder b),
  ]) = _$AssetJourneyDisposalRequestDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyDisposalRequestDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyDisposalRequestDto> get serializer =>
      _$AssetJourneyDisposalRequestDtoSerializer();
}

class _$AssetJourneyDisposalRequestDtoSerializer
    implements PrimitiveSerializer<AssetJourneyDisposalRequestDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyDisposalRequestDto,
    _$AssetJourneyDisposalRequestDto,
  ];

  @override
  final String wireName = r'AssetJourneyDisposalRequestDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyDisposalRequestDto object, {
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
    yield r'assetId';
    yield serializers.serialize(
      object.assetId,
      specifiedType: const FullType(String),
    );
    yield r'method';
    yield serializers.serialize(
      object.method,
      specifiedType: const FullType(AssetJourneyDisposalRequestDtoMethodEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'review';
    yield serializers.serialize(
      object.review,
      specifiedType: const FullType(AssetJourneyDisposalReviewDto),
    );
    yield r'baseCustodyVersion';
    yield serializers.serialize(
      object.baseCustodyVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyDisposalRequestDto object, {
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
    required AssetJourneyDisposalRequestDtoBuilder result,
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
        case r'assetId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assetId = valueDes;
          break;
        case r'method':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetJourneyDisposalRequestDtoMethodEnum,
                    ),
                  )
                  as AssetJourneyDisposalRequestDtoMethodEnum;
          result.method = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'review':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetJourneyDisposalReviewDto,
                    ),
                  )
                  as AssetJourneyDisposalReviewDto;
          result.review.replace(valueDes);
          break;
        case r'baseCustodyVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseCustodyVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyDisposalRequestDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyDisposalRequestDtoBuilder();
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

class AssetJourneyDisposalRequestDtoMethodEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'TRANSFER')
  static const AssetJourneyDisposalRequestDtoMethodEnum TRANSFER =
      _$assetJourneyDisposalRequestDtoMethodEnum_TRANSFER;
  @BuiltValueEnumConst(wireName: r'SALE')
  static const AssetJourneyDisposalRequestDtoMethodEnum SALE =
      _$assetJourneyDisposalRequestDtoMethodEnum_SALE;
  @BuiltValueEnumConst(wireName: r'DONATION')
  static const AssetJourneyDisposalRequestDtoMethodEnum DONATION =
      _$assetJourneyDisposalRequestDtoMethodEnum_DONATION;
  @BuiltValueEnumConst(wireName: r'DESTRUCTION')
  static const AssetJourneyDisposalRequestDtoMethodEnum DESTRUCTION =
      _$assetJourneyDisposalRequestDtoMethodEnum_DESTRUCTION;

  static Serializer<AssetJourneyDisposalRequestDtoMethodEnum> get serializer =>
      _$assetJourneyDisposalRequestDtoMethodEnumSerializer;

  const AssetJourneyDisposalRequestDtoMethodEnum._(String name) : super(name);

  static BuiltSet<AssetJourneyDisposalRequestDtoMethodEnum> get values =>
      _$assetJourneyDisposalRequestDtoMethodEnumValues;
  static AssetJourneyDisposalRequestDtoMethodEnum valueOf(String name) =>
      _$assetJourneyDisposalRequestDtoMethodEnumValueOf(name);
}
