//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_journey_work_order_part_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_work_order_dto.g.dart';

/// AssetJourneyWorkOrderDto
///
/// Properties:
/// * [organizationId] - School-leaf organization id
/// * [intentId] - Stable intent id; a retry reuses it
/// * [faultId]
/// * [performerId]
/// * [parts]
/// * [costAmount]
/// * [costCurrency]
/// * [evidenceRef] - Typed evidence reference (OWNER-FILE-001)
/// * [resolution]
@BuiltValue()
abstract class AssetJourneyWorkOrderDto
    implements
        Built<AssetJourneyWorkOrderDto, AssetJourneyWorkOrderDtoBuilder> {
  /// School-leaf organization id
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  /// Stable intent id; a retry reuses it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'faultId')
  String get faultId;

  @BuiltValueField(wireName: r'performerId')
  String get performerId;

  @BuiltValueField(wireName: r'parts')
  BuiltList<AssetJourneyWorkOrderPartDto> get parts;

  @BuiltValueField(wireName: r'costAmount')
  String get costAmount;

  @BuiltValueField(wireName: r'costCurrency')
  String get costCurrency;

  /// Typed evidence reference (OWNER-FILE-001)
  @BuiltValueField(wireName: r'evidenceRef')
  String get evidenceRef;

  @BuiltValueField(wireName: r'resolution')
  String? get resolution;

  AssetJourneyWorkOrderDto._();

  factory AssetJourneyWorkOrderDto([
    void updates(AssetJourneyWorkOrderDtoBuilder b),
  ]) = _$AssetJourneyWorkOrderDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyWorkOrderDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyWorkOrderDto> get serializer =>
      _$AssetJourneyWorkOrderDtoSerializer();
}

class _$AssetJourneyWorkOrderDtoSerializer
    implements PrimitiveSerializer<AssetJourneyWorkOrderDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyWorkOrderDto,
    _$AssetJourneyWorkOrderDto,
  ];

  @override
  final String wireName = r'AssetJourneyWorkOrderDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyWorkOrderDto object, {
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
    yield r'faultId';
    yield serializers.serialize(
      object.faultId,
      specifiedType: const FullType(String),
    );
    yield r'performerId';
    yield serializers.serialize(
      object.performerId,
      specifiedType: const FullType(String),
    );
    yield r'parts';
    yield serializers.serialize(
      object.parts,
      specifiedType: const FullType(BuiltList, [
        FullType(AssetJourneyWorkOrderPartDto),
      ]),
    );
    yield r'costAmount';
    yield serializers.serialize(
      object.costAmount,
      specifiedType: const FullType(String),
    );
    yield r'costCurrency';
    yield serializers.serialize(
      object.costCurrency,
      specifiedType: const FullType(String),
    );
    yield r'evidenceRef';
    yield serializers.serialize(
      object.evidenceRef,
      specifiedType: const FullType(String),
    );
    if (object.resolution != null) {
      yield r'resolution';
      yield serializers.serialize(
        object.resolution,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyWorkOrderDto object, {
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
    required AssetJourneyWorkOrderDtoBuilder result,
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
        case r'faultId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.faultId = valueDes;
          break;
        case r'performerId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.performerId = valueDes;
          break;
        case r'parts':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AssetJourneyWorkOrderPartDto),
                    ]),
                  )
                  as BuiltList<AssetJourneyWorkOrderPartDto>;
          result.parts.replace(valueDes);
          break;
        case r'costAmount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.costAmount = valueDes;
          break;
        case r'costCurrency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.costCurrency = valueDes;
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
        case r'resolution':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resolution = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyWorkOrderDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyWorkOrderDtoBuilder();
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
