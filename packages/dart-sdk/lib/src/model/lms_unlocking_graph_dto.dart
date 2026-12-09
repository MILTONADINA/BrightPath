//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/lms_unlocking_edge_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_unlocking_graph_dto.g.dart';

/// LmsUnlockingGraphDto
///
/// Properties:
/// * [intentId] - Durable intent id; a repeat returns the recorded result.
/// * [organizationId] - Leaf school the graph is configured for.
/// * [baseVersion] - Current graph version (0 when none exists).
/// * [edges]
@BuiltValue()
abstract class LmsUnlockingGraphDto
    implements Built<LmsUnlockingGraphDto, LmsUnlockingGraphDtoBuilder> {
  /// Durable intent id; a repeat returns the recorded result.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school the graph is configured for.
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Current graph version (0 when none exists).
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'edges')
  BuiltList<LmsUnlockingEdgeDto> get edges;

  LmsUnlockingGraphDto._();

  factory LmsUnlockingGraphDto([void updates(LmsUnlockingGraphDtoBuilder b)]) =
      _$LmsUnlockingGraphDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsUnlockingGraphDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsUnlockingGraphDto> get serializer =>
      _$LmsUnlockingGraphDtoSerializer();
}

class _$LmsUnlockingGraphDtoSerializer
    implements PrimitiveSerializer<LmsUnlockingGraphDto> {
  @override
  final Iterable<Type> types = const [
    LmsUnlockingGraphDto,
    _$LmsUnlockingGraphDto,
  ];

  @override
  final String wireName = r'LmsUnlockingGraphDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsUnlockingGraphDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'edges';
    yield serializers.serialize(
      object.edges,
      specifiedType: const FullType(BuiltList, [FullType(LmsUnlockingEdgeDto)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsUnlockingGraphDto object, {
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
    required LmsUnlockingGraphDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'edges':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(LmsUnlockingEdgeDto),
                    ]),
                  )
                  as BuiltList<LmsUnlockingEdgeDto>;
          result.edges.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsUnlockingGraphDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsUnlockingGraphDtoBuilder();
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
