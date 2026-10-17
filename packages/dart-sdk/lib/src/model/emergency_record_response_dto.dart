//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'emergency_record_response_dto.g.dart';

/// EmergencyRecordResponseDto
///
/// Properties:
/// * [id]
/// * [replayed]
@BuiltValue()
abstract class EmergencyRecordResponseDto
    implements
        Built<EmergencyRecordResponseDto, EmergencyRecordResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'replayed')
  bool? get replayed;

  EmergencyRecordResponseDto._();

  factory EmergencyRecordResponseDto([
    void updates(EmergencyRecordResponseDtoBuilder b),
  ]) = _$EmergencyRecordResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EmergencyRecordResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EmergencyRecordResponseDto> get serializer =>
      _$EmergencyRecordResponseDtoSerializer();
}

class _$EmergencyRecordResponseDtoSerializer
    implements PrimitiveSerializer<EmergencyRecordResponseDto> {
  @override
  final Iterable<Type> types = const [
    EmergencyRecordResponseDto,
    _$EmergencyRecordResponseDto,
  ];

  @override
  final String wireName = r'EmergencyRecordResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EmergencyRecordResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    if (object.replayed != null) {
      yield r'replayed';
      yield serializers.serialize(
        object.replayed,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    EmergencyRecordResponseDto object, {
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
    required EmergencyRecordResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'replayed':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.replayed = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  EmergencyRecordResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EmergencyRecordResponseDtoBuilder();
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
