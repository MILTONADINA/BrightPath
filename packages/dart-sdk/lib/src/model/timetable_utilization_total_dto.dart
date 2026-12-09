//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_utilization_total_dto.g.dart';

/// TimetableUtilizationTotalDto
///
/// Properties:
/// * [resourceKind]
/// * [resources]
/// * [reservedMinutes]
@BuiltValue()
abstract class TimetableUtilizationTotalDto
    implements
        Built<
          TimetableUtilizationTotalDto,
          TimetableUtilizationTotalDtoBuilder
        > {
  @BuiltValueField(wireName: r'resource_kind')
  String get resourceKind;

  @BuiltValueField(wireName: r'resources')
  int get resources;

  @BuiltValueField(wireName: r'reserved_minutes')
  int get reservedMinutes;

  TimetableUtilizationTotalDto._();

  factory TimetableUtilizationTotalDto([
    void updates(TimetableUtilizationTotalDtoBuilder b),
  ]) = _$TimetableUtilizationTotalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableUtilizationTotalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableUtilizationTotalDto> get serializer =>
      _$TimetableUtilizationTotalDtoSerializer();
}

class _$TimetableUtilizationTotalDtoSerializer
    implements PrimitiveSerializer<TimetableUtilizationTotalDto> {
  @override
  final Iterable<Type> types = const [
    TimetableUtilizationTotalDto,
    _$TimetableUtilizationTotalDto,
  ];

  @override
  final String wireName = r'TimetableUtilizationTotalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableUtilizationTotalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'resource_kind';
    yield serializers.serialize(
      object.resourceKind,
      specifiedType: const FullType(String),
    );
    yield r'resources';
    yield serializers.serialize(
      object.resources,
      specifiedType: const FullType(int),
    );
    yield r'reserved_minutes';
    yield serializers.serialize(
      object.reservedMinutes,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableUtilizationTotalDto object, {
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
    required TimetableUtilizationTotalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'resource_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resourceKind = valueDes;
          break;
        case r'resources':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.resources = valueDes;
          break;
        case r'reserved_minutes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.reservedMinutes = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableUtilizationTotalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableUtilizationTotalDtoBuilder();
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
