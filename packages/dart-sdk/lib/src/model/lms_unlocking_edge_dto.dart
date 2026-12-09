//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_unlocking_edge_dto.g.dart';

/// LmsUnlockingEdgeDto
///
/// Properties:
/// * [moduleId] - Module that is unlocked by the prerequisite.
/// * [requiresModuleId] - Module that must be completed first.
@BuiltValue()
abstract class LmsUnlockingEdgeDto
    implements Built<LmsUnlockingEdgeDto, LmsUnlockingEdgeDtoBuilder> {
  /// Module that is unlocked by the prerequisite.
  @BuiltValueField(wireName: r'module_id')
  String get moduleId;

  /// Module that must be completed first.
  @BuiltValueField(wireName: r'requires_module_id')
  String get requiresModuleId;

  LmsUnlockingEdgeDto._();

  factory LmsUnlockingEdgeDto([void updates(LmsUnlockingEdgeDtoBuilder b)]) =
      _$LmsUnlockingEdgeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsUnlockingEdgeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsUnlockingEdgeDto> get serializer =>
      _$LmsUnlockingEdgeDtoSerializer();
}

class _$LmsUnlockingEdgeDtoSerializer
    implements PrimitiveSerializer<LmsUnlockingEdgeDto> {
  @override
  final Iterable<Type> types = const [
    LmsUnlockingEdgeDto,
    _$LmsUnlockingEdgeDto,
  ];

  @override
  final String wireName = r'LmsUnlockingEdgeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsUnlockingEdgeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'module_id';
    yield serializers.serialize(
      object.moduleId,
      specifiedType: const FullType(String),
    );
    yield r'requires_module_id';
    yield serializers.serialize(
      object.requiresModuleId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsUnlockingEdgeDto object, {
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
    required LmsUnlockingEdgeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'module_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.moduleId = valueDes;
          break;
        case r'requires_module_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.requiresModuleId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsUnlockingEdgeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsUnlockingEdgeDtoBuilder();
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
