//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'replace_timetable_entries_response_dto.g.dart';

/// ReplaceTimetableEntriesResponseDto
///
/// Properties:
/// * [success]
/// * [deleted]
/// * [created]
@BuiltValue()
abstract class ReplaceTimetableEntriesResponseDto
    implements
        Built<
          ReplaceTimetableEntriesResponseDto,
          ReplaceTimetableEntriesResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'deleted')
  num get deleted;

  @BuiltValueField(wireName: r'created')
  num get created;

  ReplaceTimetableEntriesResponseDto._();

  factory ReplaceTimetableEntriesResponseDto([
    void updates(ReplaceTimetableEntriesResponseDtoBuilder b),
  ]) = _$ReplaceTimetableEntriesResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReplaceTimetableEntriesResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReplaceTimetableEntriesResponseDto> get serializer =>
      _$ReplaceTimetableEntriesResponseDtoSerializer();
}

class _$ReplaceTimetableEntriesResponseDtoSerializer
    implements PrimitiveSerializer<ReplaceTimetableEntriesResponseDto> {
  @override
  final Iterable<Type> types = const [
    ReplaceTimetableEntriesResponseDto,
    _$ReplaceTimetableEntriesResponseDto,
  ];

  @override
  final String wireName = r'ReplaceTimetableEntriesResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReplaceTimetableEntriesResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'deleted';
    yield serializers.serialize(
      object.deleted,
      specifiedType: const FullType(num),
    );
    yield r'created';
    yield serializers.serialize(
      object.created,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ReplaceTimetableEntriesResponseDto object, {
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
    required ReplaceTimetableEntriesResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'deleted':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.deleted = valueDes;
          break;
        case r'created':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.created = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ReplaceTimetableEntriesResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReplaceTimetableEntriesResponseDtoBuilder();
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
