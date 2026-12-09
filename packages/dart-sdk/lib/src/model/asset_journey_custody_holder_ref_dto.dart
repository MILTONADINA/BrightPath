//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_custody_holder_ref_dto.g.dart';

/// AssetJourneyCustodyHolderRefDto
///
/// Properties:
/// * [type] - Reference kind; never a name or contact
/// * [id]
@BuiltValue()
abstract class AssetJourneyCustodyHolderRefDto
    implements
        Built<
          AssetJourneyCustodyHolderRefDto,
          AssetJourneyCustodyHolderRefDtoBuilder
        > {
  /// Reference kind; never a name or contact
  @BuiltValueField(wireName: r'type')
  AssetJourneyCustodyHolderRefDtoTypeEnum get type;
  // enum typeEnum {  staff,  user,  };

  @BuiltValueField(wireName: r'id')
  String get id;

  AssetJourneyCustodyHolderRefDto._();

  factory AssetJourneyCustodyHolderRefDto([
    void updates(AssetJourneyCustodyHolderRefDtoBuilder b),
  ]) = _$AssetJourneyCustodyHolderRefDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyCustodyHolderRefDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyCustodyHolderRefDto> get serializer =>
      _$AssetJourneyCustodyHolderRefDtoSerializer();
}

class _$AssetJourneyCustodyHolderRefDtoSerializer
    implements PrimitiveSerializer<AssetJourneyCustodyHolderRefDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyCustodyHolderRefDto,
    _$AssetJourneyCustodyHolderRefDto,
  ];

  @override
  final String wireName = r'AssetJourneyCustodyHolderRefDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyCustodyHolderRefDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'type';
    yield serializers.serialize(
      object.type,
      specifiedType: const FullType(AssetJourneyCustodyHolderRefDtoTypeEnum),
    );
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyCustodyHolderRefDto object, {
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
    required AssetJourneyCustodyHolderRefDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetJourneyCustodyHolderRefDtoTypeEnum,
                    ),
                  )
                  as AssetJourneyCustodyHolderRefDtoTypeEnum;
          result.type = valueDes;
          break;
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyCustodyHolderRefDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyCustodyHolderRefDtoBuilder();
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

class AssetJourneyCustodyHolderRefDtoTypeEnum extends EnumClass {
  /// Reference kind; never a name or contact
  @BuiltValueEnumConst(wireName: r'staff')
  static const AssetJourneyCustodyHolderRefDtoTypeEnum staff =
      _$assetJourneyCustodyHolderRefDtoTypeEnum_staff;

  /// Reference kind; never a name or contact
  @BuiltValueEnumConst(wireName: r'user')
  static const AssetJourneyCustodyHolderRefDtoTypeEnum user =
      _$assetJourneyCustodyHolderRefDtoTypeEnum_user;

  static Serializer<AssetJourneyCustodyHolderRefDtoTypeEnum> get serializer =>
      _$assetJourneyCustodyHolderRefDtoTypeEnumSerializer;

  const AssetJourneyCustodyHolderRefDtoTypeEnum._(String name) : super(name);

  static BuiltSet<AssetJourneyCustodyHolderRefDtoTypeEnum> get values =>
      _$assetJourneyCustodyHolderRefDtoTypeEnumValues;
  static AssetJourneyCustodyHolderRefDtoTypeEnum valueOf(String name) =>
      _$assetJourneyCustodyHolderRefDtoTypeEnumValueOf(name);
}
