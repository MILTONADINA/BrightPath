//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'record_boundary_published_calendar_dto.g.dart';

/// RecordBoundaryPublishedCalendarDto
///
/// Properties:
/// * [id]
/// * [versionNo]
@BuiltValue()
abstract class RecordBoundaryPublishedCalendarDto
    implements
        Built<RecordBoundaryPublishedCalendarDto,
            RecordBoundaryPublishedCalendarDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version_no')
  num get versionNo;

  RecordBoundaryPublishedCalendarDto._();

  factory RecordBoundaryPublishedCalendarDto(
          [void updates(RecordBoundaryPublishedCalendarDtoBuilder b)]) =
      _$RecordBoundaryPublishedCalendarDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecordBoundaryPublishedCalendarDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecordBoundaryPublishedCalendarDto> get serializer =>
      _$RecordBoundaryPublishedCalendarDtoSerializer();
}

class _$RecordBoundaryPublishedCalendarDtoSerializer
    implements PrimitiveSerializer<RecordBoundaryPublishedCalendarDto> {
  @override
  final Iterable<Type> types = const [
    RecordBoundaryPublishedCalendarDto,
    _$RecordBoundaryPublishedCalendarDto
  ];

  @override
  final String wireName = r'RecordBoundaryPublishedCalendarDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecordBoundaryPublishedCalendarDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield serializers.serialize(
      object.versionNo,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecordBoundaryPublishedCalendarDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required RecordBoundaryPublishedCalendarDtoBuilder result,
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
        case r'version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.versionNo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecordBoundaryPublishedCalendarDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecordBoundaryPublishedCalendarDtoBuilder();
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
