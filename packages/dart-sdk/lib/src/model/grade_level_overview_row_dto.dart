//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grade_level_overview_row_dto.g.dart';

/// GradeLevelOverviewRowDto
///
/// Properties:
/// * [gradeLevelId]
/// * [name]
/// * [level]
/// * [students]
/// * [classes]
/// * [avgAttendance] - Present percentage over the last 30 days. Null when the caller holds no school-leadership role for this grade school (INV-TENANCY-020).
@BuiltValue()
abstract class GradeLevelOverviewRowDto
    implements
        Built<GradeLevelOverviewRowDto, GradeLevelOverviewRowDtoBuilder> {
  @BuiltValueField(wireName: r'gradeLevelId')
  String get gradeLevelId;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'level')
  num get level;

  @BuiltValueField(wireName: r'students')
  num get students;

  @BuiltValueField(wireName: r'classes')
  num get classes;

  /// Present percentage over the last 30 days. Null when the caller holds no school-leadership role for this grade school (INV-TENANCY-020).
  @BuiltValueField(wireName: r'avgAttendance')
  num? get avgAttendance;

  GradeLevelOverviewRowDto._();

  factory GradeLevelOverviewRowDto([
    void updates(GradeLevelOverviewRowDtoBuilder b),
  ]) = _$GradeLevelOverviewRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradeLevelOverviewRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradeLevelOverviewRowDto> get serializer =>
      _$GradeLevelOverviewRowDtoSerializer();
}

class _$GradeLevelOverviewRowDtoSerializer
    implements PrimitiveSerializer<GradeLevelOverviewRowDto> {
  @override
  final Iterable<Type> types = const [
    GradeLevelOverviewRowDto,
    _$GradeLevelOverviewRowDto,
  ];

  @override
  final String wireName = r'GradeLevelOverviewRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradeLevelOverviewRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'gradeLevelId';
    yield serializers.serialize(
      object.gradeLevelId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'level';
    yield serializers.serialize(
      object.level,
      specifiedType: const FullType(num),
    );
    yield r'students';
    yield serializers.serialize(
      object.students,
      specifiedType: const FullType(num),
    );
    yield r'classes';
    yield serializers.serialize(
      object.classes,
      specifiedType: const FullType(num),
    );
    yield r'avgAttendance';
    yield object.avgAttendance == null
        ? null
        : serializers.serialize(
            object.avgAttendance,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    GradeLevelOverviewRowDto object, {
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
    required GradeLevelOverviewRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'gradeLevelId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gradeLevelId = valueDes;
          break;
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'level':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.level = valueDes;
          break;
        case r'students':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.students = valueDes;
          break;
        case r'classes':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.classes = valueDes;
          break;
        case r'avgAttendance':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.avgAttendance = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradeLevelOverviewRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradeLevelOverviewRowDtoBuilder();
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
