//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_mentorship_inventory_kill_dto.g.dart';

/// AlumniMentorshipInventoryKillDto
///
/// Properties:
/// * [intentId]
@BuiltValue()
abstract class AlumniMentorshipInventoryKillDto
    implements
        Built<
          AlumniMentorshipInventoryKillDto,
          AlumniMentorshipInventoryKillDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  AlumniMentorshipInventoryKillDto._();

  factory AlumniMentorshipInventoryKillDto([
    void updates(AlumniMentorshipInventoryKillDtoBuilder b),
  ]) = _$AlumniMentorshipInventoryKillDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniMentorshipInventoryKillDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniMentorshipInventoryKillDto> get serializer =>
      _$AlumniMentorshipInventoryKillDtoSerializer();
}

class _$AlumniMentorshipInventoryKillDtoSerializer
    implements PrimitiveSerializer<AlumniMentorshipInventoryKillDto> {
  @override
  final Iterable<Type> types = const [
    AlumniMentorshipInventoryKillDto,
    _$AlumniMentorshipInventoryKillDto,
  ];

  @override
  final String wireName = r'AlumniMentorshipInventoryKillDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniMentorshipInventoryKillDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniMentorshipInventoryKillDto object, {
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
    required AlumniMentorshipInventoryKillDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniMentorshipInventoryKillDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniMentorshipInventoryKillDtoBuilder();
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
