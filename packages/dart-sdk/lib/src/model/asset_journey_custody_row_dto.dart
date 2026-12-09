//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_journey_custody_holder_ref_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_custody_row_dto.g.dart';

/// AssetJourneyCustodyRowDto
///
/// Properties:
/// * [id]
/// * [state]
/// * [location]
/// * [custodyVersion]
/// * [holderRef]
/// * [holderSource]
/// * [missing] - Missing source values, explicit
@BuiltValue()
abstract class AssetJourneyCustodyRowDto
    implements
        Built<AssetJourneyCustodyRowDto, AssetJourneyCustodyRowDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'state')
  AssetJourneyCustodyRowDtoStateEnum get state;
  // enum stateEnum {  ACTIVE,  DISPOSED,  MISSING,  OUT_OF_SERVICE,  };

  @BuiltValueField(wireName: r'location')
  String? get location;

  @BuiltValueField(wireName: r'custodyVersion')
  num get custodyVersion;

  @BuiltValueField(wireName: r'holderRef')
  AssetJourneyCustodyHolderRefDto? get holderRef;

  @BuiltValueField(wireName: r'holderSource')
  AssetJourneyCustodyRowDtoHolderSourceEnum get holderSource;
  // enum holderSourceEnum {  JOURNEY,  PROJECTION,  UNKNOWN_AT_AS_OF,  };

  /// Missing source values, explicit
  @BuiltValueField(wireName: r'missing')
  BuiltList<String> get missing;

  AssetJourneyCustodyRowDto._();

  factory AssetJourneyCustodyRowDto([
    void updates(AssetJourneyCustodyRowDtoBuilder b),
  ]) = _$AssetJourneyCustodyRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyCustodyRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyCustodyRowDto> get serializer =>
      _$AssetJourneyCustodyRowDtoSerializer();
}

class _$AssetJourneyCustodyRowDtoSerializer
    implements PrimitiveSerializer<AssetJourneyCustodyRowDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyCustodyRowDto,
    _$AssetJourneyCustodyRowDto,
  ];

  @override
  final String wireName = r'AssetJourneyCustodyRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyCustodyRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(AssetJourneyCustodyRowDtoStateEnum),
    );
    yield r'location';
    yield object.location == null
        ? null
        : serializers.serialize(
            object.location,
            specifiedType: const FullType.nullable(String),
          );
    yield r'custodyVersion';
    yield serializers.serialize(
      object.custodyVersion,
      specifiedType: const FullType(num),
    );
    yield r'holderRef';
    yield object.holderRef == null
        ? null
        : serializers.serialize(
            object.holderRef,
            specifiedType: const FullType.nullable(
              AssetJourneyCustodyHolderRefDto,
            ),
          );
    yield r'holderSource';
    yield serializers.serialize(
      object.holderSource,
      specifiedType: const FullType(AssetJourneyCustodyRowDtoHolderSourceEnum),
    );
    yield r'missing';
    yield serializers.serialize(
      object.missing,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyCustodyRowDto object, {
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
    required AssetJourneyCustodyRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetJourneyCustodyRowDtoStateEnum,
                    ),
                  )
                  as AssetJourneyCustodyRowDtoStateEnum;
          result.state = valueDes;
          break;
        case r'location':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.location = valueDes;
          break;
        case r'custodyVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.custodyVersion = valueDes;
          break;
        case r'holderRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AssetJourneyCustodyHolderRefDto,
                    ),
                  )
                  as AssetJourneyCustodyHolderRefDto?;
          if (valueDes == null) continue;
          result.holderRef.replace(valueDes);
          break;
        case r'holderSource':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetJourneyCustodyRowDtoHolderSourceEnum,
                    ),
                  )
                  as AssetJourneyCustodyRowDtoHolderSourceEnum;
          result.holderSource = valueDes;
          break;
        case r'missing':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.missing.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyCustodyRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyCustodyRowDtoBuilder();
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

class AssetJourneyCustodyRowDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACTIVE')
  static const AssetJourneyCustodyRowDtoStateEnum ACTIVE =
      _$assetJourneyCustodyRowDtoStateEnum_ACTIVE;
  @BuiltValueEnumConst(wireName: r'DISPOSED')
  static const AssetJourneyCustodyRowDtoStateEnum DISPOSED =
      _$assetJourneyCustodyRowDtoStateEnum_DISPOSED;
  @BuiltValueEnumConst(wireName: r'MISSING')
  static const AssetJourneyCustodyRowDtoStateEnum MISSING =
      _$assetJourneyCustodyRowDtoStateEnum_MISSING;
  @BuiltValueEnumConst(wireName: r'OUT_OF_SERVICE')
  static const AssetJourneyCustodyRowDtoStateEnum OUT_OF_SERVICE =
      _$assetJourneyCustodyRowDtoStateEnum_OUT_OF_SERVICE;

  static Serializer<AssetJourneyCustodyRowDtoStateEnum> get serializer =>
      _$assetJourneyCustodyRowDtoStateEnumSerializer;

  const AssetJourneyCustodyRowDtoStateEnum._(String name) : super(name);

  static BuiltSet<AssetJourneyCustodyRowDtoStateEnum> get values =>
      _$assetJourneyCustodyRowDtoStateEnumValues;
  static AssetJourneyCustodyRowDtoStateEnum valueOf(String name) =>
      _$assetJourneyCustodyRowDtoStateEnumValueOf(name);
}

class AssetJourneyCustodyRowDtoHolderSourceEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'JOURNEY')
  static const AssetJourneyCustodyRowDtoHolderSourceEnum JOURNEY =
      _$assetJourneyCustodyRowDtoHolderSourceEnum_JOURNEY;
  @BuiltValueEnumConst(wireName: r'PROJECTION')
  static const AssetJourneyCustodyRowDtoHolderSourceEnum PROJECTION =
      _$assetJourneyCustodyRowDtoHolderSourceEnum_PROJECTION;
  @BuiltValueEnumConst(wireName: r'UNKNOWN_AT_AS_OF')
  static const AssetJourneyCustodyRowDtoHolderSourceEnum UNKNOWN_AT_AS_OF =
      _$assetJourneyCustodyRowDtoHolderSourceEnum_UNKNOWN_AT_AS_OF;

  static Serializer<AssetJourneyCustodyRowDtoHolderSourceEnum> get serializer =>
      _$assetJourneyCustodyRowDtoHolderSourceEnumSerializer;

  const AssetJourneyCustodyRowDtoHolderSourceEnum._(String name) : super(name);

  static BuiltSet<AssetJourneyCustodyRowDtoHolderSourceEnum> get values =>
      _$assetJourneyCustodyRowDtoHolderSourceEnumValues;
  static AssetJourneyCustodyRowDtoHolderSourceEnum valueOf(String name) =>
      _$assetJourneyCustodyRowDtoHolderSourceEnumValueOf(name);
}
