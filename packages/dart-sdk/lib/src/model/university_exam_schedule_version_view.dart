//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_schedule_version_view.g.dart';

/// UniversityExamScheduleVersionView
///
/// Properties:
/// * [id]
/// * [scheduleVersion]
/// * [slotCount]
/// * [replayed]
@BuiltValue()
abstract class UniversityExamScheduleVersionView
    implements
        Built<
          UniversityExamScheduleVersionView,
          UniversityExamScheduleVersionViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'schedule_version')
  int get scheduleVersion;

  @BuiltValueField(wireName: r'slot_count')
  int get slotCount;

  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  UniversityExamScheduleVersionView._();

  factory UniversityExamScheduleVersionView([
    void updates(UniversityExamScheduleVersionViewBuilder b),
  ]) = _$UniversityExamScheduleVersionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamScheduleVersionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamScheduleVersionView> get serializer =>
      _$UniversityExamScheduleVersionViewSerializer();
}

class _$UniversityExamScheduleVersionViewSerializer
    implements PrimitiveSerializer<UniversityExamScheduleVersionView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamScheduleVersionView,
    _$UniversityExamScheduleVersionView,
  ];

  @override
  final String wireName = r'UniversityExamScheduleVersionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamScheduleVersionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'schedule_version';
    yield serializers.serialize(
      object.scheduleVersion,
      specifiedType: const FullType(int),
    );
    yield r'slot_count';
    yield serializers.serialize(
      object.slotCount,
      specifiedType: const FullType(int),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamScheduleVersionView object, {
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
    required UniversityExamScheduleVersionViewBuilder result,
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
        case r'schedule_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.scheduleVersion = valueDes;
          break;
        case r'slot_count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.slotCount = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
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
  UniversityExamScheduleVersionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamScheduleVersionViewBuilder();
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
