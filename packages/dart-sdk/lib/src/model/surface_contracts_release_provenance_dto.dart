//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'surface_contracts_release_provenance_dto.g.dart';

/// SurfaceContractsReleaseProvenanceDto
///
/// Properties:
/// * [sourceTreeHash]
/// * [builder]
/// * [receiptRef]
@BuiltValue()
abstract class SurfaceContractsReleaseProvenanceDto
    implements
        Built<
          SurfaceContractsReleaseProvenanceDto,
          SurfaceContractsReleaseProvenanceDtoBuilder
        > {
  @BuiltValueField(wireName: r'sourceTreeHash')
  String get sourceTreeHash;

  @BuiltValueField(wireName: r'builder')
  String get builder;

  @BuiltValueField(wireName: r'receiptRef')
  String get receiptRef;

  SurfaceContractsReleaseProvenanceDto._();

  factory SurfaceContractsReleaseProvenanceDto([
    void updates(SurfaceContractsReleaseProvenanceDtoBuilder b),
  ]) = _$SurfaceContractsReleaseProvenanceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SurfaceContractsReleaseProvenanceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SurfaceContractsReleaseProvenanceDto> get serializer =>
      _$SurfaceContractsReleaseProvenanceDtoSerializer();
}

class _$SurfaceContractsReleaseProvenanceDtoSerializer
    implements PrimitiveSerializer<SurfaceContractsReleaseProvenanceDto> {
  @override
  final Iterable<Type> types = const [
    SurfaceContractsReleaseProvenanceDto,
    _$SurfaceContractsReleaseProvenanceDto,
  ];

  @override
  final String wireName = r'SurfaceContractsReleaseProvenanceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SurfaceContractsReleaseProvenanceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'sourceTreeHash';
    yield serializers.serialize(
      object.sourceTreeHash,
      specifiedType: const FullType(String),
    );
    yield r'builder';
    yield serializers.serialize(
      object.builder,
      specifiedType: const FullType(String),
    );
    yield r'receiptRef';
    yield serializers.serialize(
      object.receiptRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SurfaceContractsReleaseProvenanceDto object, {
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
    required SurfaceContractsReleaseProvenanceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'sourceTreeHash':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceTreeHash = valueDes;
          break;
        case r'builder':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.builder = valueDes;
          break;
        case r'receiptRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.receiptRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SurfaceContractsReleaseProvenanceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SurfaceContractsReleaseProvenanceDtoBuilder();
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
