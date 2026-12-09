//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_resource_window_dto.g.dart';

/// RecordBoundaryResourceWindowDto
///
/// Properties:
/// * [weekday] - ISO weekday, 1 = Monday
/// * [startsAt]
/// * [endsAt]
@BuiltValue()
abstract class RecordBoundaryResourceWindowDto
    implements
        Built<
          RecordBoundaryResourceWindowDto,
          RecordBoundaryResourceWindowDtoBuilder
        > {
  /// ISO weekday, 1 = Monday
  @BuiltValueField(wireName: r'weekday')
  num get weekday;

  @BuiltValueField(wireName: r'starts_at')
  String get startsAt;

  @BuiltValueField(wireName: r'ends_at')
  String get endsAt;

  RecordBoundaryResourceWindowDto._();

  factory RecordBoundaryResourceWindowDto([
    void updates(RecordBoundaryResourceWindowDtoBuilder b),
  ]) = _$RecordBoundaryResourceWindowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryResourceWindowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryResourceWindowDto> get serializer =>
      _$RecordBoundaryResourceWindowDtoSerializer();
}

class _$RecordBoundaryResourceWindowDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryResourceWindowDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryResourceWindowDto,
    _$RecordBoundaryResourceWindowDto,
  ];

  @override
  final String wireName = r'RecordBoundaryResourceWindowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryResourceWindowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'weekday';
    yield serializers.serialize(
      object.weekday,
      specifiedType: const FullType(num),
    );
    yield r'starts_at';
    yield serializers.serialize(
      object.startsAt,
      specifiedType: const FullType(String),
    );
    yield r'ends_at';
    yield serializers.serialize(
      object.endsAt,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryResourceWindowDto object, {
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
    required RecordBoundaryResourceWindowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'weekday':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.weekday = valueDes;
          break;
        case r'starts_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startsAt = valueDes;
          break;
        case r'ends_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endsAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryResourceWindowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryResourceWindowDtoBuilder();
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
