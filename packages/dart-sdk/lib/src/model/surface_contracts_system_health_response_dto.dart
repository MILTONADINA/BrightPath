//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/surface_contracts_release_health_identity_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'surface_contracts_system_health_response_dto.g.dart';

/// SurfaceContractsSystemHealthResponseDto
///
/// Properties:
/// * [database]
/// * [storage]
/// * [functions]
/// * [release]
/// * [lastChecked]
@BuiltValue()
abstract class SurfaceContractsSystemHealthResponseDto
    implements
        Built<
          SurfaceContractsSystemHealthResponseDto,
          SurfaceContractsSystemHealthResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'database')
  SurfaceContractsSystemHealthResponseDtoDatabaseEnum get database;
  // enum databaseEnum {  healthy,  down,  };

  @BuiltValueField(wireName: r'storage')
  SurfaceContractsSystemHealthResponseDtoStorageEnum get storage;
  // enum storageEnum {  healthy,  unconfigured,  };

  @BuiltValueField(wireName: r'functions')
  SurfaceContractsSystemHealthResponseDtoFunctionsEnum get functions;
  // enum functionsEnum {  healthy,  down,  };

  @BuiltValueField(wireName: r'release')
  SurfaceContractsReleaseHealthIdentityDto get release;

  @BuiltValueField(wireName: r'lastChecked')
  DateTime get lastChecked;

  SurfaceContractsSystemHealthResponseDto._();

  factory SurfaceContractsSystemHealthResponseDto([
    void updates(SurfaceContractsSystemHealthResponseDtoBuilder b),
  ]) = _$SurfaceContractsSystemHealthResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SurfaceContractsSystemHealthResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SurfaceContractsSystemHealthResponseDto> get serializer =>
      _$SurfaceContractsSystemHealthResponseDtoSerializer();
}

class _$SurfaceContractsSystemHealthResponseDtoSerializer
    implements PrimitiveSerializer<SurfaceContractsSystemHealthResponseDto> {
  @override
  final Iterable<Type> types = const [
    SurfaceContractsSystemHealthResponseDto,
    _$SurfaceContractsSystemHealthResponseDto,
  ];

  @override
  final String wireName = r'SurfaceContractsSystemHealthResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SurfaceContractsSystemHealthResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'database';
    yield serializers.serialize(
      object.database,
      specifiedType: const FullType(
        SurfaceContractsSystemHealthResponseDtoDatabaseEnum,
      ),
    );
    yield r'storage';
    yield serializers.serialize(
      object.storage,
      specifiedType: const FullType(
        SurfaceContractsSystemHealthResponseDtoStorageEnum,
      ),
    );
    yield r'functions';
    yield serializers.serialize(
      object.functions,
      specifiedType: const FullType(
        SurfaceContractsSystemHealthResponseDtoFunctionsEnum,
      ),
    );
    yield r'release';
    yield serializers.serialize(
      object.release,
      specifiedType: const FullType(SurfaceContractsReleaseHealthIdentityDto),
    );
    yield r'lastChecked';
    yield serializers.serialize(
      object.lastChecked,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SurfaceContractsSystemHealthResponseDto object, {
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
    required SurfaceContractsSystemHealthResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'database':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SurfaceContractsSystemHealthResponseDtoDatabaseEnum,
                    ),
                  )
                  as SurfaceContractsSystemHealthResponseDtoDatabaseEnum;
          result.database = valueDes;
          break;
        case r'storage':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SurfaceContractsSystemHealthResponseDtoStorageEnum,
                    ),
                  )
                  as SurfaceContractsSystemHealthResponseDtoStorageEnum;
          result.storage = valueDes;
          break;
        case r'functions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SurfaceContractsSystemHealthResponseDtoFunctionsEnum,
                    ),
                  )
                  as SurfaceContractsSystemHealthResponseDtoFunctionsEnum;
          result.functions = valueDes;
          break;
        case r'release':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      SurfaceContractsReleaseHealthIdentityDto,
                    ),
                  )
                  as SurfaceContractsReleaseHealthIdentityDto;
          result.release.replace(valueDes);
          break;
        case r'lastChecked':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.lastChecked = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SurfaceContractsSystemHealthResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SurfaceContractsSystemHealthResponseDtoBuilder();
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

class SurfaceContractsSystemHealthResponseDtoDatabaseEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'healthy')
  static const SurfaceContractsSystemHealthResponseDtoDatabaseEnum healthy =
      _$surfaceContractsSystemHealthResponseDtoDatabaseEnum_healthy;
  @BuiltValueEnumConst(wireName: r'down')
  static const SurfaceContractsSystemHealthResponseDtoDatabaseEnum down =
      _$surfaceContractsSystemHealthResponseDtoDatabaseEnum_down;

  static Serializer<SurfaceContractsSystemHealthResponseDtoDatabaseEnum>
  get serializer =>
      _$surfaceContractsSystemHealthResponseDtoDatabaseEnumSerializer;

  const SurfaceContractsSystemHealthResponseDtoDatabaseEnum._(String name)
    : super(name);

  static BuiltSet<SurfaceContractsSystemHealthResponseDtoDatabaseEnum>
  get values => _$surfaceContractsSystemHealthResponseDtoDatabaseEnumValues;
  static SurfaceContractsSystemHealthResponseDtoDatabaseEnum valueOf(
    String name,
  ) => _$surfaceContractsSystemHealthResponseDtoDatabaseEnumValueOf(name);
}

class SurfaceContractsSystemHealthResponseDtoStorageEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'healthy')
  static const SurfaceContractsSystemHealthResponseDtoStorageEnum healthy =
      _$surfaceContractsSystemHealthResponseDtoStorageEnum_healthy;
  @BuiltValueEnumConst(wireName: r'unconfigured')
  static const SurfaceContractsSystemHealthResponseDtoStorageEnum unconfigured =
      _$surfaceContractsSystemHealthResponseDtoStorageEnum_unconfigured;

  static Serializer<SurfaceContractsSystemHealthResponseDtoStorageEnum>
  get serializer =>
      _$surfaceContractsSystemHealthResponseDtoStorageEnumSerializer;

  const SurfaceContractsSystemHealthResponseDtoStorageEnum._(String name)
    : super(name);

  static BuiltSet<SurfaceContractsSystemHealthResponseDtoStorageEnum>
  get values => _$surfaceContractsSystemHealthResponseDtoStorageEnumValues;
  static SurfaceContractsSystemHealthResponseDtoStorageEnum valueOf(
    String name,
  ) => _$surfaceContractsSystemHealthResponseDtoStorageEnumValueOf(name);
}

class SurfaceContractsSystemHealthResponseDtoFunctionsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'healthy')
  static const SurfaceContractsSystemHealthResponseDtoFunctionsEnum healthy =
      _$surfaceContractsSystemHealthResponseDtoFunctionsEnum_healthy;
  @BuiltValueEnumConst(wireName: r'down')
  static const SurfaceContractsSystemHealthResponseDtoFunctionsEnum down =
      _$surfaceContractsSystemHealthResponseDtoFunctionsEnum_down;

  static Serializer<SurfaceContractsSystemHealthResponseDtoFunctionsEnum>
  get serializer =>
      _$surfaceContractsSystemHealthResponseDtoFunctionsEnumSerializer;

  const SurfaceContractsSystemHealthResponseDtoFunctionsEnum._(String name)
    : super(name);

  static BuiltSet<SurfaceContractsSystemHealthResponseDtoFunctionsEnum>
  get values => _$surfaceContractsSystemHealthResponseDtoFunctionsEnumValues;
  static SurfaceContractsSystemHealthResponseDtoFunctionsEnum valueOf(
    String name,
  ) => _$surfaceContractsSystemHealthResponseDtoFunctionsEnumValueOf(name);
}
