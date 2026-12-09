//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/date.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_academic_period_version_view.g.dart';

/// UniversityTertiaryAcademicPeriodVersionView
///
/// Properties:
/// * [periodId]
/// * [model]
/// * [timezone] - IANA timezone of the school
/// * [startDate]
/// * [endDate]
/// * [registrationStart]
/// * [registrationEnd]
/// * [addDropEnd]
/// * [midBreakStart] - Absent when the version has no mid-term break
/// * [midBreakEnd]
/// * [examStart]
/// * [examEnd]
/// * [resultPublicationDate]
/// * [effectiveFrom]
/// * [version]
@BuiltValue()
abstract class UniversityTertiaryAcademicPeriodVersionView
    implements
        Built<
          UniversityTertiaryAcademicPeriodVersionView,
          UniversityTertiaryAcademicPeriodVersionViewBuilder
        > {
  @BuiltValueField(wireName: r'periodId')
  String get periodId;

  @BuiltValueField(wireName: r'model')
  UniversityTertiaryAcademicPeriodVersionViewModelEnum get model;
  // enum modelEnum {  semester,  trimester,  block,  other,  };

  /// IANA timezone of the school
  @BuiltValueField(wireName: r'timezone')
  String get timezone;

  @BuiltValueField(wireName: r'startDate')
  Date get startDate;

  @BuiltValueField(wireName: r'endDate')
  Date get endDate;

  @BuiltValueField(wireName: r'registrationStart')
  Date get registrationStart;

  @BuiltValueField(wireName: r'registrationEnd')
  Date get registrationEnd;

  @BuiltValueField(wireName: r'addDropEnd')
  Date get addDropEnd;

  /// Absent when the version has no mid-term break
  @BuiltValueField(wireName: r'midBreakStart')
  Date? get midBreakStart;

  @BuiltValueField(wireName: r'midBreakEnd')
  Date? get midBreakEnd;

  @BuiltValueField(wireName: r'examStart')
  Date get examStart;

  @BuiltValueField(wireName: r'examEnd')
  Date get examEnd;

  @BuiltValueField(wireName: r'resultPublicationDate')
  Date get resultPublicationDate;

  @BuiltValueField(wireName: r'effectiveFrom')
  Date get effectiveFrom;

  @BuiltValueField(wireName: r'version')
  int get version;

  UniversityTertiaryAcademicPeriodVersionView._();

  factory UniversityTertiaryAcademicPeriodVersionView([
    void updates(UniversityTertiaryAcademicPeriodVersionViewBuilder b),
  ]) = _$UniversityTertiaryAcademicPeriodVersionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityTertiaryAcademicPeriodVersionViewBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryAcademicPeriodVersionView>
  get serializer => _$UniversityTertiaryAcademicPeriodVersionViewSerializer();
}

class _$UniversityTertiaryAcademicPeriodVersionViewSerializer
    implements
        PrimitiveSerializer<UniversityTertiaryAcademicPeriodVersionView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryAcademicPeriodVersionView,
    _$UniversityTertiaryAcademicPeriodVersionView,
  ];

  @override
  final String wireName = r'UniversityTertiaryAcademicPeriodVersionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryAcademicPeriodVersionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'periodId';
    yield serializers.serialize(
      object.periodId,
      specifiedType: const FullType(String),
    );
    yield r'model';
    yield serializers.serialize(
      object.model,
      specifiedType: const FullType(
        UniversityTertiaryAcademicPeriodVersionViewModelEnum,
      ),
    );
    yield r'timezone';
    yield serializers.serialize(
      object.timezone,
      specifiedType: const FullType(String),
    );
    yield r'startDate';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(Date),
    );
    yield r'endDate';
    yield serializers.serialize(
      object.endDate,
      specifiedType: const FullType(Date),
    );
    yield r'registrationStart';
    yield serializers.serialize(
      object.registrationStart,
      specifiedType: const FullType(Date),
    );
    yield r'registrationEnd';
    yield serializers.serialize(
      object.registrationEnd,
      specifiedType: const FullType(Date),
    );
    yield r'addDropEnd';
    yield serializers.serialize(
      object.addDropEnd,
      specifiedType: const FullType(Date),
    );
    if (object.midBreakStart != null) {
      yield r'midBreakStart';
      yield serializers.serialize(
        object.midBreakStart,
        specifiedType: const FullType(Date),
      );
    }
    if (object.midBreakEnd != null) {
      yield r'midBreakEnd';
      yield serializers.serialize(
        object.midBreakEnd,
        specifiedType: const FullType(Date),
      );
    }
    yield r'examStart';
    yield serializers.serialize(
      object.examStart,
      specifiedType: const FullType(Date),
    );
    yield r'examEnd';
    yield serializers.serialize(
      object.examEnd,
      specifiedType: const FullType(Date),
    );
    yield r'resultPublicationDate';
    yield serializers.serialize(
      object.resultPublicationDate,
      specifiedType: const FullType(Date),
    );
    yield r'effectiveFrom';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(Date),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryAcademicPeriodVersionView object, {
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
    required UniversityTertiaryAcademicPeriodVersionViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'periodId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodId = valueDes;
          break;
        case r'model':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityTertiaryAcademicPeriodVersionViewModelEnum,
                    ),
                  )
                  as UniversityTertiaryAcademicPeriodVersionViewModelEnum;
          result.model = valueDes;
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
        case r'startDate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.startDate = valueDes;
          break;
        case r'endDate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.endDate = valueDes;
          break;
        case r'registrationStart':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.registrationStart = valueDes;
          break;
        case r'registrationEnd':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.registrationEnd = valueDes;
          break;
        case r'addDropEnd':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.addDropEnd = valueDes;
          break;
        case r'midBreakStart':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.midBreakStart = valueDes;
          break;
        case r'midBreakEnd':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.midBreakEnd = valueDes;
          break;
        case r'examStart':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.examStart = valueDes;
          break;
        case r'examEnd':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.examEnd = valueDes;
          break;
        case r'resultPublicationDate':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.resultPublicationDate = valueDes;
          break;
        case r'effectiveFrom':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(Date),
                  )
                  as Date;
          result.effectiveFrom = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiaryAcademicPeriodVersionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiaryAcademicPeriodVersionViewBuilder();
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

class UniversityTertiaryAcademicPeriodVersionViewModelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'semester')
  static const UniversityTertiaryAcademicPeriodVersionViewModelEnum semester =
      _$universityTertiaryAcademicPeriodVersionViewModelEnum_semester;
  @BuiltValueEnumConst(wireName: r'trimester')
  static const UniversityTertiaryAcademicPeriodVersionViewModelEnum trimester =
      _$universityTertiaryAcademicPeriodVersionViewModelEnum_trimester;
  @BuiltValueEnumConst(wireName: r'block')
  static const UniversityTertiaryAcademicPeriodVersionViewModelEnum block =
      _$universityTertiaryAcademicPeriodVersionViewModelEnum_block;
  @BuiltValueEnumConst(wireName: r'other')
  static const UniversityTertiaryAcademicPeriodVersionViewModelEnum other =
      _$universityTertiaryAcademicPeriodVersionViewModelEnum_other;

  static Serializer<UniversityTertiaryAcademicPeriodVersionViewModelEnum>
  get serializer =>
      _$universityTertiaryAcademicPeriodVersionViewModelEnumSerializer;

  const UniversityTertiaryAcademicPeriodVersionViewModelEnum._(String name)
    : super(name);

  static BuiltSet<UniversityTertiaryAcademicPeriodVersionViewModelEnum>
  get values => _$universityTertiaryAcademicPeriodVersionViewModelEnumValues;
  static UniversityTertiaryAcademicPeriodVersionViewModelEnum valueOf(
    String name,
  ) => _$universityTertiaryAcademicPeriodVersionViewModelEnumValueOf(name);
}
