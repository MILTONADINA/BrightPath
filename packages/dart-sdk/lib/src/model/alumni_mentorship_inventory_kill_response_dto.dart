//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_mentorship_inventory_kill_response_dto.g.dart';

/// AlumniMentorshipInventoryKillResponseDto
///
/// Properties:
/// * [id]
/// * [killSwitch] - Always true once killed
@BuiltValue()
abstract class AlumniMentorshipInventoryKillResponseDto
    implements
        Built<
          AlumniMentorshipInventoryKillResponseDto,
          AlumniMentorshipInventoryKillResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Always true once killed
  @BuiltValueField(wireName: r'kill_switch')
  bool get killSwitch;

  AlumniMentorshipInventoryKillResponseDto._();

  factory AlumniMentorshipInventoryKillResponseDto([
    void updates(AlumniMentorshipInventoryKillResponseDtoBuilder b),
  ]) = _$AlumniMentorshipInventoryKillResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniMentorshipInventoryKillResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniMentorshipInventoryKillResponseDto> get serializer =>
      _$AlumniMentorshipInventoryKillResponseDtoSerializer();
}

class _$AlumniMentorshipInventoryKillResponseDtoSerializer
    implements PrimitiveSerializer<AlumniMentorshipInventoryKillResponseDto> {
  @override
  final Iterable<Type> types = const [
    AlumniMentorshipInventoryKillResponseDto,
    _$AlumniMentorshipInventoryKillResponseDto,
  ];

  @override
  final String wireName = r'AlumniMentorshipInventoryKillResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniMentorshipInventoryKillResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'kill_switch';
    yield serializers.serialize(
      object.killSwitch,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniMentorshipInventoryKillResponseDto object, {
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
    required AlumniMentorshipInventoryKillResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'kill_switch':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.killSwitch = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniMentorshipInventoryKillResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniMentorshipInventoryKillResponseDtoBuilder();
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
