//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_transition_dto.g.dart';

/// AssetJourneyTransitionDto
///
/// Properties:
/// * [organizationId] - School-leaf organization id
/// * [intentId] - Stable intent id; a retry reuses it
/// * [kind]
/// * [baseCustodyVersion]
/// * [reason]
/// * [toHolderId] - New holder for REASSIGN
@BuiltValue()
abstract class AssetJourneyTransitionDto
    implements
        Built<AssetJourneyTransitionDto, AssetJourneyTransitionDtoBuilder> {
  /// School-leaf organization id
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  /// Stable intent id; a retry reuses it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'kind')
  AssetJourneyTransitionDtoKindEnum get kind;
  // enum kindEnum {  REVOKE,  LOST,  RETURN,  REASSIGN,  };

  @BuiltValueField(wireName: r'baseCustodyVersion')
  num get baseCustodyVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// New holder for REASSIGN
  @BuiltValueField(wireName: r'toHolderId')
  String? get toHolderId;

  AssetJourneyTransitionDto._();

  factory AssetJourneyTransitionDto([
    void updates(AssetJourneyTransitionDtoBuilder b),
  ]) = _$AssetJourneyTransitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyTransitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyTransitionDto> get serializer =>
      _$AssetJourneyTransitionDtoSerializer();
}

class _$AssetJourneyTransitionDtoSerializer
    implements PrimitiveSerializer<AssetJourneyTransitionDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyTransitionDto,
    _$AssetJourneyTransitionDto,
  ];

  @override
  final String wireName = r'AssetJourneyTransitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyTransitionDto object, {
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
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(AssetJourneyTransitionDtoKindEnum),
    );
    yield r'baseCustodyVersion';
    yield serializers.serialize(
      object.baseCustodyVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.toHolderId != null) {
      yield r'toHolderId';
      yield serializers.serialize(
        object.toHolderId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyTransitionDto object, {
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
    required AssetJourneyTransitionDtoBuilder result,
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetJourneyTransitionDtoKindEnum,
                    ),
                  )
                  as AssetJourneyTransitionDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'baseCustodyVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseCustodyVersion = valueDes;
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
        case r'toHolderId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.toHolderId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyTransitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyTransitionDtoBuilder();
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

class AssetJourneyTransitionDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'REVOKE')
  static const AssetJourneyTransitionDtoKindEnum REVOKE =
      _$assetJourneyTransitionDtoKindEnum_REVOKE;
  @BuiltValueEnumConst(wireName: r'LOST')
  static const AssetJourneyTransitionDtoKindEnum LOST =
      _$assetJourneyTransitionDtoKindEnum_LOST;
  @BuiltValueEnumConst(wireName: r'RETURN')
  static const AssetJourneyTransitionDtoKindEnum RETURN =
      _$assetJourneyTransitionDtoKindEnum_RETURN;
  @BuiltValueEnumConst(wireName: r'REASSIGN')
  static const AssetJourneyTransitionDtoKindEnum REASSIGN =
      _$assetJourneyTransitionDtoKindEnum_REASSIGN;

  static Serializer<AssetJourneyTransitionDtoKindEnum> get serializer =>
      _$assetJourneyTransitionDtoKindEnumSerializer;

  const AssetJourneyTransitionDtoKindEnum._(String name) : super(name);

  static BuiltSet<AssetJourneyTransitionDtoKindEnum> get values =>
      _$assetJourneyTransitionDtoKindEnumValues;
  static AssetJourneyTransitionDtoKindEnum valueOf(String name) =>
      _$assetJourneyTransitionDtoKindEnumValueOf(name);
}
