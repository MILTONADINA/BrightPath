//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'timetable_projection_version_dto.g.dart';

/// TimetableProjectionVersionDto
///
/// Properties:
/// * [id]
/// * [versionNo]
/// * [schoolTimezone]
@BuiltValue()
abstract class TimetableProjectionVersionDto
    implements
        Built<
          TimetableProjectionVersionDto,
          TimetableProjectionVersionDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version_no')
  int? get versionNo;

  @BuiltValueField(wireName: r'school_timezone')
  String get schoolTimezone;

  TimetableProjectionVersionDto._();

  factory TimetableProjectionVersionDto([
    void updates(TimetableProjectionVersionDtoBuilder b),
  ]) = _$TimetableProjectionVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TimetableProjectionVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TimetableProjectionVersionDto> get serializer =>
      _$TimetableProjectionVersionDtoSerializer();
}

class _$TimetableProjectionVersionDtoSerializer
    implements PrimitiveSerializer<TimetableProjectionVersionDto> {
  @override
  final Iterable<Type> types = const [
    TimetableProjectionVersionDto,
    _$TimetableProjectionVersionDto,
  ];

  @override
  final String wireName = r'TimetableProjectionVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TimetableProjectionVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version_no';
    yield object.versionNo == null
        ? null
        : serializers.serialize(
            object.versionNo,
            specifiedType: const FullType.nullable(int),
          );
    yield r'school_timezone';
    yield serializers.serialize(
      object.schoolTimezone,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TimetableProjectionVersionDto object, {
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
    required TimetableProjectionVersionDtoBuilder result,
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
        case r'version_no':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.versionNo = valueDes;
          break;
        case r'school_timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.schoolTimezone = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TimetableProjectionVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TimetableProjectionVersionDtoBuilder();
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
