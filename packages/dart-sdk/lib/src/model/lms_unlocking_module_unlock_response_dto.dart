//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_unlocking_module_unlock_response_dto.g.dart';

/// LmsUnlockingModuleUnlockResponseDto
///
/// Properties:
/// * [moduleId]
/// * [unlocked]
/// * [blockedBy] - Prerequisite modules not yet authoritatively complete.
@BuiltValue()
abstract class LmsUnlockingModuleUnlockResponseDto
    implements
        Built<
          LmsUnlockingModuleUnlockResponseDto,
          LmsUnlockingModuleUnlockResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'module_id')
  String get moduleId;

  @BuiltValueField(wireName: r'unlocked')
  bool get unlocked;

  /// Prerequisite modules not yet authoritatively complete.
  @BuiltValueField(wireName: r'blocked_by')
  BuiltList<String> get blockedBy;

  LmsUnlockingModuleUnlockResponseDto._();

  factory LmsUnlockingModuleUnlockResponseDto([
    void updates(LmsUnlockingModuleUnlockResponseDtoBuilder b),
  ]) = _$LmsUnlockingModuleUnlockResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsUnlockingModuleUnlockResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsUnlockingModuleUnlockResponseDto> get serializer =>
      _$LmsUnlockingModuleUnlockResponseDtoSerializer();
}

class _$LmsUnlockingModuleUnlockResponseDtoSerializer
    implements PrimitiveSerializer<LmsUnlockingModuleUnlockResponseDto> {
  @override
  final Iterable<Type> types = const [
    LmsUnlockingModuleUnlockResponseDto,
    _$LmsUnlockingModuleUnlockResponseDto,
  ];

  @override
  final String wireName = r'LmsUnlockingModuleUnlockResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsUnlockingModuleUnlockResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'module_id';
    yield serializers.serialize(
      object.moduleId,
      specifiedType: const FullType(String),
    );
    yield r'unlocked';
    yield serializers.serialize(
      object.unlocked,
      specifiedType: const FullType(bool),
    );
    yield r'blocked_by';
    yield serializers.serialize(
      object.blockedBy,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsUnlockingModuleUnlockResponseDto object, {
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
    required LmsUnlockingModuleUnlockResponseDtoBuilder result,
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
        case r'unlocked':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.unlocked = valueDes;
          break;
        case r'blocked_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.blockedBy.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsUnlockingModuleUnlockResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsUnlockingModuleUnlockResponseDtoBuilder();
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
