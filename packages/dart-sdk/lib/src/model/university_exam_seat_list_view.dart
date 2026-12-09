//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/university_exam_seat_reservation_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_seat_list_view.g.dart';

/// UniversityExamSeatListView
///
/// Properties:
/// * [seats]
/// * [studentsAllocated]
@BuiltValue()
abstract class UniversityExamSeatListView
    implements
        Built<UniversityExamSeatListView, UniversityExamSeatListViewBuilder> {
  @BuiltValueField(wireName: r'seats')
  BuiltList<UniversityExamSeatReservationView> get seats;

  @BuiltValueField(wireName: r'students_allocated')
  int get studentsAllocated;

  UniversityExamSeatListView._();

  factory UniversityExamSeatListView([
    void updates(UniversityExamSeatListViewBuilder b),
  ]) = _$UniversityExamSeatListView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamSeatListViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamSeatListView> get serializer =>
      _$UniversityExamSeatListViewSerializer();
}

class _$UniversityExamSeatListViewSerializer
    implements PrimitiveSerializer<UniversityExamSeatListView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamSeatListView,
    _$UniversityExamSeatListView,
  ];

  @override
  final String wireName = r'UniversityExamSeatListView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamSeatListView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'seats';
    yield serializers.serialize(
      object.seats,
      specifiedType: const FullType(BuiltList, [
        FullType(UniversityExamSeatReservationView),
      ]),
    );
    yield r'students_allocated';
    yield serializers.serialize(
      object.studentsAllocated,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamSeatListView object, {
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
    required UniversityExamSeatListViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'seats':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(UniversityExamSeatReservationView),
                    ]),
                  )
                  as BuiltList<UniversityExamSeatReservationView>;
          result.seats.replace(valueDes);
          break;
        case r'students_allocated':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.studentsAllocated = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamSeatListView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamSeatListViewBuilder();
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
