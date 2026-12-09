//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/university_tertiary_calendar_publication_view.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_tertiary_academic_period_write_view.g.dart';

/// UniversityTertiaryAcademicPeriodWriteView
///
/// Properties:
/// * [status]
/// * [periodKey]
/// * [organizationId]
/// * [version]
/// * [model]
/// * [calendar]
@BuiltValue()
abstract class UniversityTertiaryAcademicPeriodWriteView
    implements
        Built<
          UniversityTertiaryAcademicPeriodWriteView,
          UniversityTertiaryAcademicPeriodWriteViewBuilder
        > {
  @BuiltValueField(wireName: r'status')
  UniversityTertiaryAcademicPeriodWriteViewStatusEnum get status;
  // enum statusEnum {  applied,  replayed,  };

  @BuiltValueField(wireName: r'period_key')
  String get periodKey;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'model')
  UniversityTertiaryAcademicPeriodWriteViewModelEnum get model;
  // enum modelEnum {  semester,  trimester,  block,  other,  };

  @BuiltValueField(wireName: r'calendar')
  UniversityTertiaryCalendarPublicationView get calendar;

  UniversityTertiaryAcademicPeriodWriteView._();

  factory UniversityTertiaryAcademicPeriodWriteView([
    void updates(UniversityTertiaryAcademicPeriodWriteViewBuilder b),
  ]) = _$UniversityTertiaryAcademicPeriodWriteView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityTertiaryAcademicPeriodWriteViewBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityTertiaryAcademicPeriodWriteView> get serializer =>
      _$UniversityTertiaryAcademicPeriodWriteViewSerializer();
}

class _$UniversityTertiaryAcademicPeriodWriteViewSerializer
    implements PrimitiveSerializer<UniversityTertiaryAcademicPeriodWriteView> {
  @override
  final Iterable<Type> types = const [
    UniversityTertiaryAcademicPeriodWriteView,
    _$UniversityTertiaryAcademicPeriodWriteView,
  ];

  @override
  final String wireName = r'UniversityTertiaryAcademicPeriodWriteView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityTertiaryAcademicPeriodWriteView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(
        UniversityTertiaryAcademicPeriodWriteViewStatusEnum,
      ),
    );
    yield r'period_key';
    yield serializers.serialize(
      object.periodKey,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'model';
    yield serializers.serialize(
      object.model,
      specifiedType: const FullType(
        UniversityTertiaryAcademicPeriodWriteViewModelEnum,
      ),
    );
    yield r'calendar';
    yield serializers.serialize(
      object.calendar,
      specifiedType: const FullType(UniversityTertiaryCalendarPublicationView),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityTertiaryAcademicPeriodWriteView object, {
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
    required UniversityTertiaryAcademicPeriodWriteViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityTertiaryAcademicPeriodWriteViewStatusEnum,
                    ),
                  )
                  as UniversityTertiaryAcademicPeriodWriteViewStatusEnum;
          result.status = valueDes;
          break;
        case r'period_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodKey = valueDes;
          break;
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
          break;
        case r'model':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityTertiaryAcademicPeriodWriteViewModelEnum,
                    ),
                  )
                  as UniversityTertiaryAcademicPeriodWriteViewModelEnum;
          result.model = valueDes;
          break;
        case r'calendar':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityTertiaryCalendarPublicationView,
                    ),
                  )
                  as UniversityTertiaryCalendarPublicationView;
          result.calendar.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityTertiaryAcademicPeriodWriteView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityTertiaryAcademicPeriodWriteViewBuilder();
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

class UniversityTertiaryAcademicPeriodWriteViewStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'applied')
  static const UniversityTertiaryAcademicPeriodWriteViewStatusEnum applied =
      _$universityTertiaryAcademicPeriodWriteViewStatusEnum_applied;
  @BuiltValueEnumConst(wireName: r'replayed')
  static const UniversityTertiaryAcademicPeriodWriteViewStatusEnum replayed =
      _$universityTertiaryAcademicPeriodWriteViewStatusEnum_replayed;

  static Serializer<UniversityTertiaryAcademicPeriodWriteViewStatusEnum>
  get serializer =>
      _$universityTertiaryAcademicPeriodWriteViewStatusEnumSerializer;

  const UniversityTertiaryAcademicPeriodWriteViewStatusEnum._(String name)
    : super(name);

  static BuiltSet<UniversityTertiaryAcademicPeriodWriteViewStatusEnum>
  get values => _$universityTertiaryAcademicPeriodWriteViewStatusEnumValues;
  static UniversityTertiaryAcademicPeriodWriteViewStatusEnum valueOf(
    String name,
  ) => _$universityTertiaryAcademicPeriodWriteViewStatusEnumValueOf(name);
}

class UniversityTertiaryAcademicPeriodWriteViewModelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'semester')
  static const UniversityTertiaryAcademicPeriodWriteViewModelEnum semester =
      _$universityTertiaryAcademicPeriodWriteViewModelEnum_semester;
  @BuiltValueEnumConst(wireName: r'trimester')
  static const UniversityTertiaryAcademicPeriodWriteViewModelEnum trimester =
      _$universityTertiaryAcademicPeriodWriteViewModelEnum_trimester;
  @BuiltValueEnumConst(wireName: r'block')
  static const UniversityTertiaryAcademicPeriodWriteViewModelEnum block =
      _$universityTertiaryAcademicPeriodWriteViewModelEnum_block;
  @BuiltValueEnumConst(wireName: r'other')
  static const UniversityTertiaryAcademicPeriodWriteViewModelEnum other =
      _$universityTertiaryAcademicPeriodWriteViewModelEnum_other;

  static Serializer<UniversityTertiaryAcademicPeriodWriteViewModelEnum>
  get serializer =>
      _$universityTertiaryAcademicPeriodWriteViewModelEnumSerializer;

  const UniversityTertiaryAcademicPeriodWriteViewModelEnum._(String name)
    : super(name);

  static BuiltSet<UniversityTertiaryAcademicPeriodWriteViewModelEnum>
  get values => _$universityTertiaryAcademicPeriodWriteViewModelEnumValues;
  static UniversityTertiaryAcademicPeriodWriteViewModelEnum valueOf(
    String name,
  ) => _$universityTertiaryAcademicPeriodWriteViewModelEnumValueOf(name);
}
