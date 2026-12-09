//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/university_exam_suppressible_cell_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_venue_utilisation_report_row.g.dart';

/// UniversityExamVenueUtilisationReportRow
///
/// Properties:
/// * [slotId]
/// * [venueId]
/// * [capacity]
/// * [seatsReserved]
@BuiltValue()
abstract class UniversityExamVenueUtilisationReportRow
    implements
        Built<
          UniversityExamVenueUtilisationReportRow,
          UniversityExamVenueUtilisationReportRowBuilder
        > {
  @BuiltValueField(wireName: r'slot_id')
  String get slotId;

  @BuiltValueField(wireName: r'venue_id')
  String? get venueId;

  @BuiltValueField(wireName: r'capacity')
  int? get capacity;

  @BuiltValueField(wireName: r'seats_reserved')
  UniversityExamSuppressibleCellView get seatsReserved;

  UniversityExamVenueUtilisationReportRow._();

  factory UniversityExamVenueUtilisationReportRow([
    void updates(UniversityExamVenueUtilisationReportRowBuilder b),
  ]) = _$UniversityExamVenueUtilisationReportRow;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamVenueUtilisationReportRowBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamVenueUtilisationReportRow> get serializer =>
      _$UniversityExamVenueUtilisationReportRowSerializer();
}

class _$UniversityExamVenueUtilisationReportRowSerializer
    implements PrimitiveSerializer<UniversityExamVenueUtilisationReportRow> {
  @override
  final Iterable<Type> types = const [
    UniversityExamVenueUtilisationReportRow,
    _$UniversityExamVenueUtilisationReportRow,
  ];

  @override
  final String wireName = r'UniversityExamVenueUtilisationReportRow';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamVenueUtilisationReportRow object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'slot_id';
    yield serializers.serialize(
      object.slotId,
      specifiedType: const FullType(String),
    );
    yield r'venue_id';
    yield object.venueId == null
        ? null
        : serializers.serialize(
            object.venueId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'capacity';
    yield object.capacity == null
        ? null
        : serializers.serialize(
            object.capacity,
            specifiedType: const FullType.nullable(int),
          );
    yield r'seats_reserved';
    yield serializers.serialize(
      object.seatsReserved,
      specifiedType: const FullType(UniversityExamSuppressibleCellView),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamVenueUtilisationReportRow object, {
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
    required UniversityExamVenueUtilisationReportRowBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'slot_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.slotId = valueDes;
          break;
        case r'venue_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.venueId = valueDes;
          break;
        case r'capacity':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.capacity = valueDes;
          break;
        case r'seats_reserved':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityExamSuppressibleCellView,
                    ),
                  )
                  as UniversityExamSuppressibleCellView;
          result.seatsReserved.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamVenueUtilisationReportRow deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamVenueUtilisationReportRowBuilder();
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
