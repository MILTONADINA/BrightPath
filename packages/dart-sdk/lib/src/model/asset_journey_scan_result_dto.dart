//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_scan_result_dto.g.dart';

/// AssetJourneyScanResultDto
///
/// Properties:
/// * [result]
/// * [reason]
/// * [currentVersion] - Current custody version, on APPLIED and STALE_CUSTODY only
/// * [deviceSequence]
@BuiltValue()
abstract class AssetJourneyScanResultDto
    implements
        Built<AssetJourneyScanResultDto, AssetJourneyScanResultDtoBuilder> {
  @BuiltValueField(wireName: r'result')
  AssetJourneyScanResultDtoResultEnum get result;
  // enum resultEnum {  APPLIED,  DUPLICATE,  CONFLICT,  STALE_CUSTODY,  UNSUPPORTED_VERSION,  };

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  /// Current custody version, on APPLIED and STALE_CUSTODY only
  @BuiltValueField(wireName: r'currentVersion')
  int? get currentVersion;

  @BuiltValueField(wireName: r'deviceSequence')
  int get deviceSequence;

  AssetJourneyScanResultDto._();

  factory AssetJourneyScanResultDto([
    void updates(AssetJourneyScanResultDtoBuilder b),
  ]) = _$AssetJourneyScanResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyScanResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyScanResultDto> get serializer =>
      _$AssetJourneyScanResultDtoSerializer();
}

class _$AssetJourneyScanResultDtoSerializer
    implements PrimitiveSerializer<AssetJourneyScanResultDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyScanResultDto,
    _$AssetJourneyScanResultDto,
  ];

  @override
  final String wireName = r'AssetJourneyScanResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyScanResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'result';
    yield serializers.serialize(
      object.result,
      specifiedType: const FullType(AssetJourneyScanResultDtoResultEnum),
    );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
    if (object.currentVersion != null) {
      yield r'currentVersion';
      yield serializers.serialize(
        object.currentVersion,
        specifiedType: const FullType(int),
      );
    }
    yield r'deviceSequence';
    yield serializers.serialize(
      object.deviceSequence,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyScanResultDto object, {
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
    required AssetJourneyScanResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetJourneyScanResultDtoResultEnum,
                    ),
                  )
                  as AssetJourneyScanResultDtoResultEnum;
          result.result = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        case r'currentVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.currentVersion = valueDes;
          break;
        case r'deviceSequence':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.deviceSequence = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyScanResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyScanResultDtoBuilder();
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

class AssetJourneyScanResultDtoResultEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPLIED')
  static const AssetJourneyScanResultDtoResultEnum APPLIED =
      _$assetJourneyScanResultDtoResultEnum_APPLIED;
  @BuiltValueEnumConst(wireName: r'DUPLICATE')
  static const AssetJourneyScanResultDtoResultEnum DUPLICATE =
      _$assetJourneyScanResultDtoResultEnum_DUPLICATE;
  @BuiltValueEnumConst(wireName: r'CONFLICT')
  static const AssetJourneyScanResultDtoResultEnum CONFLICT =
      _$assetJourneyScanResultDtoResultEnum_CONFLICT;
  @BuiltValueEnumConst(wireName: r'STALE_CUSTODY')
  static const AssetJourneyScanResultDtoResultEnum STALE_CUSTODY =
      _$assetJourneyScanResultDtoResultEnum_STALE_CUSTODY;
  @BuiltValueEnumConst(wireName: r'UNSUPPORTED_VERSION')
  static const AssetJourneyScanResultDtoResultEnum UNSUPPORTED_VERSION =
      _$assetJourneyScanResultDtoResultEnum_UNSUPPORTED_VERSION;

  static Serializer<AssetJourneyScanResultDtoResultEnum> get serializer =>
      _$assetJourneyScanResultDtoResultEnumSerializer;

  const AssetJourneyScanResultDtoResultEnum._(String name) : super(name);

  static BuiltSet<AssetJourneyScanResultDtoResultEnum> get values =>
      _$assetJourneyScanResultDtoResultEnumValues;
  static AssetJourneyScanResultDtoResultEnum valueOf(String name) =>
      _$assetJourneyScanResultDtoResultEnumValueOf(name);
}
