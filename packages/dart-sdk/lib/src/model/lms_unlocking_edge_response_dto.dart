//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_unlocking_edge_response_dto.g.dart';

/// LmsUnlockingEdgeResponseDto
///
/// Properties:
/// * [moduleId] - Module that is unlocked.
/// * [requiresModuleId] - Module required first.
@BuiltValue()
abstract class LmsUnlockingEdgeResponseDto
    implements
        Built<LmsUnlockingEdgeResponseDto, LmsUnlockingEdgeResponseDtoBuilder> {
  /// Module that is unlocked.
  @BuiltValueField(wireName: r'module_id')
  String get moduleId;

  /// Module required first.
  @BuiltValueField(wireName: r'requires_module_id')
  String get requiresModuleId;

  LmsUnlockingEdgeResponseDto._();

  factory LmsUnlockingEdgeResponseDto([
    void updates(LmsUnlockingEdgeResponseDtoBuilder b),
  ]) = _$LmsUnlockingEdgeResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsUnlockingEdgeResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsUnlockingEdgeResponseDto> get serializer =>
      _$LmsUnlockingEdgeResponseDtoSerializer();
}

class _$LmsUnlockingEdgeResponseDtoSerializer
    implements PrimitiveSerializer<LmsUnlockingEdgeResponseDto> {
  @override
  final Iterable<Type> types = const [
    LmsUnlockingEdgeResponseDto,
    _$LmsUnlockingEdgeResponseDto,
  ];

  @override
  final String wireName = r'LmsUnlockingEdgeResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsUnlockingEdgeResponseDto object, {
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
    LmsUnlockingEdgeResponseDto object, {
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
    required LmsUnlockingEdgeResponseDtoBuilder result,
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
  LmsUnlockingEdgeResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsUnlockingEdgeResponseDtoBuilder();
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
