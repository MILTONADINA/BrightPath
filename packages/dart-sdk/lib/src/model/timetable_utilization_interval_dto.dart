//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_utilization_interval_dto.g.dart';

/// TimetableUtilizationIntervalDto
///
/// Properties:
/// * [from]
/// * [to]
/// * [timezone]
@BuiltValue()
abstract class TimetableUtilizationIntervalDto
    implements
        Built<
          TimetableUtilizationIntervalDto,
          TimetableUtilizationIntervalDtoBuilder
        > {
  @BuiltValueField(wireName: r'from')
  Date get from;

  @BuiltValueField(wireName: r'to')
  Date get to;

  @BuiltValueField(wireName: r'timezone')
  String get timezone;

  TimetableUtilizationIntervalDto._();

  factory TimetableUtilizationIntervalDto([
    void updates(TimetableUtilizationIntervalDtoBuilder b),
  ]) = _$TimetableUtilizationIntervalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableUtilizationIntervalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableUtilizationIntervalDto> get serializer =>
      _$TimetableUtilizationIntervalDtoSerializer();
}

class _$TimetableUtilizationIntervalDtoSerializer
    implements PrimitiveSerializer<TimetableUtilizationIntervalDto> {
  @override
  final Iterable<Type> types = const [
    TimetableUtilizationIntervalDto,
    _$TimetableUtilizationIntervalDto,
  ];

  @override
  final String wireName = r'TimetableUtilizationIntervalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableUtilizationIntervalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'from';
    yield serializers.serialize(
      object.from,
      specifiedType: const FullType(Date),
    );
    yield r'to';
    yield serializers.serialize(object.to, specifiedType: const FullType(Date));
    yield r'timezone';
    yield serializers.serialize(
      object.timezone,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableUtilizationIntervalDto object, {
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
    required TimetableUtilizationIntervalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.from = valueDes;
          break;
        case r'to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.to = valueDes;
          break;
        case r'timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.timezone = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableUtilizationIntervalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableUtilizationIntervalDtoBuilder();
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
