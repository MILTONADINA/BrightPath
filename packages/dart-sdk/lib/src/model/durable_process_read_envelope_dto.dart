//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/durable_process_read_residual_exposure_dto.dart';
import 'package:brightpath_api/src/model/durable_process_read_capability_dto.dart';
import 'package:brightpath_api/src/model/durable_process_read_boundary_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_read_envelope_dto.g.dart';

/// DurableProcessReadEnvelopeDto
///
/// Properties:
/// * [mode]
/// * [objectId]
/// * [objectVersion] - Checksum-bound object version
/// * [variant]
/// * [bytes]
/// * [contentType]
/// * [capability]
/// * [chunkCount]
/// * [nextCheck]
/// * [residualExposure]
@BuiltValue()
abstract class DurableProcessReadEnvelopeDto
    implements
        Built<
          DurableProcessReadEnvelopeDto,
          DurableProcessReadEnvelopeDtoBuilder
        > {
  @BuiltValueField(wireName: r'mode')
  DurableProcessReadEnvelopeDtoModeEnum get mode;
  // enum modeEnum {  CAPABILITY,  PROXY,  };

  @BuiltValueField(wireName: r'object_id')
  String get objectId;

  /// Checksum-bound object version
  @BuiltValueField(wireName: r'object_version')
  String get objectVersion;

  @BuiltValueField(wireName: r'variant')
  DurableProcessReadEnvelopeDtoVariantEnum get variant;
  // enum variantEnum {  original,  };

  @BuiltValueField(wireName: r'bytes')
  num get bytes;

  @BuiltValueField(wireName: r'content_type')
  String get contentType;

  @BuiltValueField(wireName: r'capability')
  DurableProcessReadCapabilityDto? get capability;

  @BuiltValueField(wireName: r'chunk_count')
  num? get chunkCount;

  @BuiltValueField(wireName: r'next_check')
  DurableProcessReadBoundaryDto get nextCheck;

  @BuiltValueField(wireName: r'residual_exposure')
  DurableProcessReadResidualExposureDto get residualExposure;

  DurableProcessReadEnvelopeDto._();

  factory DurableProcessReadEnvelopeDto([
    void updates(DurableProcessReadEnvelopeDtoBuilder b),
  ]) = _$DurableProcessReadEnvelopeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessReadEnvelopeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessReadEnvelopeDto> get serializer =>
      _$DurableProcessReadEnvelopeDtoSerializer();
}

class _$DurableProcessReadEnvelopeDtoSerializer
    implements PrimitiveSerializer<DurableProcessReadEnvelopeDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessReadEnvelopeDto,
    _$DurableProcessReadEnvelopeDto,
  ];

  @override
  final String wireName = r'DurableProcessReadEnvelopeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessReadEnvelopeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'mode';
    yield serializers.serialize(
      object.mode,
      specifiedType: const FullType(DurableProcessReadEnvelopeDtoModeEnum),
    );
    yield r'object_id';
    yield serializers.serialize(
      object.objectId,
      specifiedType: const FullType(String),
    );
    yield r'object_version';
    yield serializers.serialize(
      object.objectVersion,
      specifiedType: const FullType(String),
    );
    yield r'variant';
    yield serializers.serialize(
      object.variant,
      specifiedType: const FullType(DurableProcessReadEnvelopeDtoVariantEnum),
    );
    yield r'bytes';
    yield serializers.serialize(
      object.bytes,
      specifiedType: const FullType(num),
    );
    yield r'content_type';
    yield serializers.serialize(
      object.contentType,
      specifiedType: const FullType(String),
    );
    if (object.capability != null) {
      yield r'capability';
      yield serializers.serialize(
        object.capability,
        specifiedType: const FullType.nullable(DurableProcessReadCapabilityDto),
      );
    }
    if (object.chunkCount != null) {
      yield r'chunk_count';
      yield serializers.serialize(
        object.chunkCount,
        specifiedType: const FullType.nullable(num),
      );
    }
    yield r'next_check';
    yield serializers.serialize(
      object.nextCheck,
      specifiedType: const FullType(DurableProcessReadBoundaryDto),
    );
    yield r'residual_exposure';
    yield serializers.serialize(
      object.residualExposure,
      specifiedType: const FullType(DurableProcessReadResidualExposureDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessReadEnvelopeDto object, {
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
    required DurableProcessReadEnvelopeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessReadEnvelopeDtoModeEnum,
                    ),
                  )
                  as DurableProcessReadEnvelopeDtoModeEnum;
          result.mode = valueDes;
          break;
        case r'object_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.objectId = valueDes;
          break;
        case r'object_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.objectVersion = valueDes;
          break;
        case r'variant':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessReadEnvelopeDtoVariantEnum,
                    ),
                  )
                  as DurableProcessReadEnvelopeDtoVariantEnum;
          result.variant = valueDes;
          break;
        case r'bytes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.bytes = valueDes;
          break;
        case r'content_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentType = valueDes;
          break;
        case r'capability':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      DurableProcessReadCapabilityDto,
                    ),
                  )
                  as DurableProcessReadCapabilityDto?;
          if (valueDes == null) continue;
          result.capability.replace(valueDes);
          break;
        case r'chunk_count':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.chunkCount = valueDes;
          break;
        case r'next_check':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessReadBoundaryDto,
                    ),
                  )
                  as DurableProcessReadBoundaryDto;
          result.nextCheck.replace(valueDes);
          break;
        case r'residual_exposure':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      DurableProcessReadResidualExposureDto,
                    ),
                  )
                  as DurableProcessReadResidualExposureDto;
          result.residualExposure.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessReadEnvelopeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessReadEnvelopeDtoBuilder();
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

class DurableProcessReadEnvelopeDtoModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CAPABILITY')
  static const DurableProcessReadEnvelopeDtoModeEnum CAPABILITY =
      _$durableProcessReadEnvelopeDtoModeEnum_CAPABILITY;
  @BuiltValueEnumConst(wireName: r'PROXY')
  static const DurableProcessReadEnvelopeDtoModeEnum PROXY =
      _$durableProcessReadEnvelopeDtoModeEnum_PROXY;

  static Serializer<DurableProcessReadEnvelopeDtoModeEnum> get serializer =>
      _$durableProcessReadEnvelopeDtoModeEnumSerializer;

  const DurableProcessReadEnvelopeDtoModeEnum._(String name) : super(name);

  static BuiltSet<DurableProcessReadEnvelopeDtoModeEnum> get values =>
      _$durableProcessReadEnvelopeDtoModeEnumValues;
  static DurableProcessReadEnvelopeDtoModeEnum valueOf(String name) =>
      _$durableProcessReadEnvelopeDtoModeEnumValueOf(name);
}

class DurableProcessReadEnvelopeDtoVariantEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'original')
  static const DurableProcessReadEnvelopeDtoVariantEnum original =
      _$durableProcessReadEnvelopeDtoVariantEnum_original;

  static Serializer<DurableProcessReadEnvelopeDtoVariantEnum> get serializer =>
      _$durableProcessReadEnvelopeDtoVariantEnumSerializer;

  const DurableProcessReadEnvelopeDtoVariantEnum._(String name) : super(name);

  static BuiltSet<DurableProcessReadEnvelopeDtoVariantEnum> get values =>
      _$durableProcessReadEnvelopeDtoVariantEnumValues;
  static DurableProcessReadEnvelopeDtoVariantEnum valueOf(String name) =>
      _$durableProcessReadEnvelopeDtoVariantEnumValueOf(name);
}
