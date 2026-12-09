//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_keys_supply_chain_posture_dto.g.dart';

/// SecurityKeysSupplyChainPostureDto
///
/// Properties:
/// * [supplyChainScans] - Current passing, populated SCAN evidence exists for the running artifact
/// * [buildProvenance] - Current passing PROVENANCE evidence exists for the running artifact
/// * [sbom] - Current passing SBOM evidence exists for the running artifact
/// * [securityHeaders] - Current passing HEADERS evidence exists for the running artifact
/// * [keyVersioning] - Every key purpose has exactly one ACTIVE key version
/// * [notes] - One static note per control, in field order
@BuiltValue()
abstract class SecurityKeysSupplyChainPostureDto
    implements
        Built<
          SecurityKeysSupplyChainPostureDto,
          SecurityKeysSupplyChainPostureDtoBuilder
        > {
  /// Current passing, populated SCAN evidence exists for the running artifact
  @BuiltValueField(wireName: r'supply_chain_scans')
  bool get supplyChainScans;

  /// Current passing PROVENANCE evidence exists for the running artifact
  @BuiltValueField(wireName: r'build_provenance')
  bool get buildProvenance;

  /// Current passing SBOM evidence exists for the running artifact
  @BuiltValueField(wireName: r'sbom')
  bool get sbom;

  /// Current passing HEADERS evidence exists for the running artifact
  @BuiltValueField(wireName: r'security_headers')
  bool get securityHeaders;

  /// Every key purpose has exactly one ACTIVE key version
  @BuiltValueField(wireName: r'key_versioning')
  bool get keyVersioning;

  /// One static note per control, in field order
  @BuiltValueField(wireName: r'notes')
  BuiltList<String> get notes;

  SecurityKeysSupplyChainPostureDto._();

  factory SecurityKeysSupplyChainPostureDto([
    void updates(SecurityKeysSupplyChainPostureDtoBuilder b),
  ]) = _$SecurityKeysSupplyChainPostureDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SecurityKeysSupplyChainPostureDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityKeysSupplyChainPostureDto> get serializer =>
      _$SecurityKeysSupplyChainPostureDtoSerializer();
}

class _$SecurityKeysSupplyChainPostureDtoSerializer
    implements PrimitiveSerializer<SecurityKeysSupplyChainPostureDto> {
  @override
  final Iterable<Type> types = const [
    SecurityKeysSupplyChainPostureDto,
    _$SecurityKeysSupplyChainPostureDto,
  ];

  @override
  final String wireName = r'SecurityKeysSupplyChainPostureDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityKeysSupplyChainPostureDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'supply_chain_scans';
    yield serializers.serialize(
      object.supplyChainScans,
      specifiedType: const FullType(bool),
    );
    yield r'build_provenance';
    yield serializers.serialize(
      object.buildProvenance,
      specifiedType: const FullType(bool),
    );
    yield r'sbom';
    yield serializers.serialize(
      object.sbom,
      specifiedType: const FullType(bool),
    );
    yield r'security_headers';
    yield serializers.serialize(
      object.securityHeaders,
      specifiedType: const FullType(bool),
    );
    yield r'key_versioning';
    yield serializers.serialize(
      object.keyVersioning,
      specifiedType: const FullType(bool),
    );
    yield r'notes';
    yield serializers.serialize(
      object.notes,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SecurityKeysSupplyChainPostureDto object, {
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
    required SecurityKeysSupplyChainPostureDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'supply_chain_scans':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.supplyChainScans = valueDes;
          break;
        case r'build_provenance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.buildProvenance = valueDes;
          break;
        case r'sbom':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.sbom = valueDes;
          break;
        case r'security_headers':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.securityHeaders = valueDes;
          break;
        case r'key_versioning':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.keyVersioning = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.notes.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SecurityKeysSupplyChainPostureDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SecurityKeysSupplyChainPostureDtoBuilder();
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
