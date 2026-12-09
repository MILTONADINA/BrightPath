//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'advanced_overview_figures_dto.g.dart';

/// AdvancedOverviewFiguresDto
///
/// Properties:
/// * [totalStudents]
/// * [newEnrollments]
/// * [withdrawals]
/// * [graduationRate]
/// * [completedCohort]
/// * [attendanceRate] - School attendance rate. null when the caller holds no school-leadership role or the covered scope has no entries (INV-TENANCY-020).
/// * [averageGPA]
/// * [collectionRate]
/// * [topPerformers]
/// * [passRate]
@BuiltValue()
abstract class AdvancedOverviewFiguresDto
    implements
        Built<AdvancedOverviewFiguresDto, AdvancedOverviewFiguresDtoBuilder> {
  @BuiltValueField(wireName: r'totalStudents')
  num get totalStudents;

  @BuiltValueField(wireName: r'newEnrollments')
  num get newEnrollments;

  @BuiltValueField(wireName: r'withdrawals')
  num get withdrawals;

  @BuiltValueField(wireName: r'graduationRate')
  num? get graduationRate;

  @BuiltValueField(wireName: r'completedCohort')
  num get completedCohort;

  /// School attendance rate. null when the caller holds no school-leadership role or the covered scope has no entries (INV-TENANCY-020).
  @BuiltValueField(wireName: r'attendanceRate')
  num? get attendanceRate;

  @BuiltValueField(wireName: r'averageGPA')
  num get averageGPA;

  @BuiltValueField(wireName: r'collectionRate')
  num get collectionRate;

  @BuiltValueField(wireName: r'topPerformers')
  num get topPerformers;

  @BuiltValueField(wireName: r'passRate')
  num get passRate;

  AdvancedOverviewFiguresDto._();

  factory AdvancedOverviewFiguresDto([
    void updates(AdvancedOverviewFiguresDtoBuilder b),
  ]) = _$AdvancedOverviewFiguresDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdvancedOverviewFiguresDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdvancedOverviewFiguresDto> get serializer =>
      _$AdvancedOverviewFiguresDtoSerializer();
}

class _$AdvancedOverviewFiguresDtoSerializer
    implements PrimitiveSerializer<AdvancedOverviewFiguresDto> {
  @override
  final Iterable<Type> types = const [
    AdvancedOverviewFiguresDto,
    _$AdvancedOverviewFiguresDto,
  ];

  @override
  final String wireName = r'AdvancedOverviewFiguresDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdvancedOverviewFiguresDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'totalStudents';
    yield serializers.serialize(
      object.totalStudents,
      specifiedType: const FullType(num),
    );
    yield r'newEnrollments';
    yield serializers.serialize(
      object.newEnrollments,
      specifiedType: const FullType(num),
    );
    yield r'withdrawals';
    yield serializers.serialize(
      object.withdrawals,
      specifiedType: const FullType(num),
    );
    yield r'graduationRate';
    yield object.graduationRate == null
        ? null
        : serializers.serialize(
            object.graduationRate,
            specifiedType: const FullType.nullable(num),
          );
    yield r'completedCohort';
    yield serializers.serialize(
      object.completedCohort,
      specifiedType: const FullType(num),
    );
    yield r'attendanceRate';
    yield object.attendanceRate == null
        ? null
        : serializers.serialize(
            object.attendanceRate,
            specifiedType: const FullType.nullable(num),
          );
    yield r'averageGPA';
    yield serializers.serialize(
      object.averageGPA,
      specifiedType: const FullType(num),
    );
    yield r'collectionRate';
    yield serializers.serialize(
      object.collectionRate,
      specifiedType: const FullType(num),
    );
    yield r'topPerformers';
    yield serializers.serialize(
      object.topPerformers,
      specifiedType: const FullType(num),
    );
    yield r'passRate';
    yield serializers.serialize(
      object.passRate,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdvancedOverviewFiguresDto object, {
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
    required AdvancedOverviewFiguresDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'totalStudents':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.totalStudents = valueDes;
          break;
        case r'newEnrollments':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.newEnrollments = valueDes;
          break;
        case r'withdrawals':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.withdrawals = valueDes;
          break;
        case r'graduationRate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.graduationRate = valueDes;
          break;
        case r'completedCohort':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.completedCohort = valueDes;
          break;
        case r'attendanceRate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.attendanceRate = valueDes;
          break;
        case r'averageGPA':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.averageGPA = valueDes;
          break;
        case r'collectionRate':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.collectionRate = valueDes;
          break;
        case r'topPerformers':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.topPerformers = valueDes;
          break;
        case r'passRate':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.passRate = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdvancedOverviewFiguresDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdvancedOverviewFiguresDtoBuilder();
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
