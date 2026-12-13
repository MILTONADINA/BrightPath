//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_alert_row_dto.g.dart';

/// AssetJourneyAlertRowDto
///
/// Properties:
/// * [kind]
/// * [itemId]
/// * [itemName]
/// * [unit]
/// * [quantity] - Exact decimal serialised as a JSON string
/// * [reorderLevel] - Effective reorder level (10 when unset) as a decimal string; null for expiry rows
/// * [lot]
/// * [expiry] - Expiry calendar day; null for low-stock rows
/// * [daysToExpiry]
@BuiltValue()
abstract class AssetJourneyAlertRowDto
    implements Built<AssetJourneyAlertRowDto, AssetJourneyAlertRowDtoBuilder> {
  @BuiltValueField(wireName: r'kind')
  AssetJourneyAlertRowDtoKindEnum get kind;
  // enum kindEnum {  LOW_STOCK,  EXPIRING_SOON,  };

  @BuiltValueField(wireName: r'item_id')
  String get itemId;

  @BuiltValueField(wireName: r'item_name')
  String get itemName;

  @BuiltValueField(wireName: r'unit')
  String? get unit;

  /// Exact decimal serialised as a JSON string
  @BuiltValueField(wireName: r'quantity')
  String get quantity;

  /// Effective reorder level (10 when unset) as a decimal string; null for expiry rows
  @BuiltValueField(wireName: r'reorder_level')
  String? get reorderLevel;

  @BuiltValueField(wireName: r'lot')
  String? get lot;

  /// Expiry calendar day; null for low-stock rows
  @BuiltValueField(wireName: r'expiry')
  Date? get expiry;

  @BuiltValueField(wireName: r'days_to_expiry')
  int? get daysToExpiry;

  AssetJourneyAlertRowDto._();

  factory AssetJourneyAlertRowDto(
          [void updates(AssetJourneyAlertRowDtoBuilder b)]) =
      _$AssetJourneyAlertRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyAlertRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyAlertRowDto> get serializer =>
      _$AssetJourneyAlertRowDtoSerializer();
}

class _$AssetJourneyAlertRowDtoSerializer
    implements PrimitiveSerializer<AssetJourneyAlertRowDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyAlertRowDto,
    _$AssetJourneyAlertRowDto
  ];

  @override
  final String wireName = r'AssetJourneyAlertRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyAlertRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(AssetJourneyAlertRowDtoKindEnum),
    );
    yield r'item_id';
    yield serializers.serialize(
      object.itemId,
      specifiedType: const FullType(String),
    );
    yield r'item_name';
    yield serializers.serialize(
      object.itemName,
      specifiedType: const FullType(String),
    );
    yield r'unit';
    yield object.unit == null
        ? null
        : serializers.serialize(
            object.unit,
            specifiedType: const FullType.nullable(String),
          );
    yield r'quantity';
    yield serializers.serialize(
      object.quantity,
      specifiedType: const FullType(String),
    );
    yield r'reorder_level';
    yield object.reorderLevel == null
        ? null
        : serializers.serialize(
            object.reorderLevel,
            specifiedType: const FullType.nullable(String),
          );
    yield r'lot';
    yield object.lot == null
        ? null
        : serializers.serialize(
            object.lot,
            specifiedType: const FullType.nullable(String),
          );
    yield r'expiry';
    yield object.expiry == null
        ? null
        : serializers.serialize(
            object.expiry,
            specifiedType: const FullType.nullable(Date),
          );
    yield r'days_to_expiry';
    yield object.daysToExpiry == null
        ? null
        : serializers.serialize(
            object.daysToExpiry,
            specifiedType: const FullType.nullable(int),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyAlertRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AssetJourneyAlertRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AssetJourneyAlertRowDtoKindEnum),
          ) as AssetJourneyAlertRowDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'item_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.itemId = valueDes;
          break;
        case r'item_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.itemName = valueDes;
          break;
        case r'unit':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.unit = valueDes;
          break;
        case r'quantity':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.quantity = valueDes;
          break;
        case r'reorder_level':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.reorderLevel = valueDes;
          break;
        case r'lot':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.lot = valueDes;
          break;
        case r'expiry':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(Date),
          ) as Date?;
          if (valueDes == null) continue;
          result.expiry = valueDes;
          break;
        case r'days_to_expiry':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(int),
          ) as int?;
          if (valueDes == null) continue;
          result.daysToExpiry = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyAlertRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyAlertRowDtoBuilder();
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

class AssetJourneyAlertRowDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'LOW_STOCK')
  static const AssetJourneyAlertRowDtoKindEnum LOW_STOCK =
      _$assetJourneyAlertRowDtoKindEnum_LOW_STOCK;
  @BuiltValueEnumConst(wireName: r'EXPIRING_SOON')
  static const AssetJourneyAlertRowDtoKindEnum EXPIRING_SOON =
      _$assetJourneyAlertRowDtoKindEnum_EXPIRING_SOON;

  static Serializer<AssetJourneyAlertRowDtoKindEnum> get serializer =>
      _$assetJourneyAlertRowDtoKindEnumSerializer;

  const AssetJourneyAlertRowDtoKindEnum._(String name) : super(name);

  static BuiltSet<AssetJourneyAlertRowDtoKindEnum> get values =>
      _$assetJourneyAlertRowDtoKindEnumValues;
  static AssetJourneyAlertRowDtoKindEnum valueOf(String name) =>
      _$assetJourneyAlertRowDtoKindEnumValueOf(name);
}
