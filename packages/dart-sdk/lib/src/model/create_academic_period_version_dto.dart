//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_academic_period_version_dto.g.dart';

/// CreateAcademicPeriodVersionDto
///
/// Properties:
/// * [intentId] - Idempotency key for this version intent
/// * [organizationId] - Leaf school the period belongs to
/// * [periodKey] - Stable key of the academic period
/// * [baseVersion] - Version the caller based this append on (0 when none exists)
/// * [model] - Selected period model; no default is applied
/// * [timezone] - IANA timezone of the school
/// * [startDate]
/// * [endDate]
/// * [registrationStart]
/// * [registrationEnd]
/// * [addDropEnd]
/// * [midBreakStart]
/// * [midBreakEnd]
/// * [examStart]
/// * [examEnd]
/// * [resultPublicationDate]
/// * [effectiveFrom] - First day this version applies; must be after the prior version
@BuiltValue()
abstract class CreateAcademicPeriodVersionDto
    implements
        Built<
          CreateAcademicPeriodVersionDto,
          CreateAcademicPeriodVersionDtoBuilder
        > {
  /// Idempotency key for this version intent
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school the period belongs to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Stable key of the academic period
  @BuiltValueField(wireName: r'period_key')
  String get periodKey;

  /// Version the caller based this append on (0 when none exists)
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  /// Selected period model; no default is applied
  @BuiltValueField(wireName: r'model')
  CreateAcademicPeriodVersionDtoModelEnum? get model;
  // enum modelEnum {  semester,  trimester,  block,  other,  };

  /// IANA timezone of the school
  @BuiltValueField(wireName: r'timezone')
  String? get timezone;

  @BuiltValueField(wireName: r'start_date')
  String? get startDate;

  @BuiltValueField(wireName: r'end_date')
  String? get endDate;

  @BuiltValueField(wireName: r'registration_start')
  String? get registrationStart;

  @BuiltValueField(wireName: r'registration_end')
  String? get registrationEnd;

  @BuiltValueField(wireName: r'add_drop_end')
  String? get addDropEnd;

  @BuiltValueField(wireName: r'mid_break_start')
  String? get midBreakStart;

  @BuiltValueField(wireName: r'mid_break_end')
  String? get midBreakEnd;

  @BuiltValueField(wireName: r'exam_start')
  String? get examStart;

  @BuiltValueField(wireName: r'exam_end')
  String? get examEnd;

  @BuiltValueField(wireName: r'result_publication_date')
  String? get resultPublicationDate;

  /// First day this version applies; must be after the prior version
  @BuiltValueField(wireName: r'effective_from')
  String? get effectiveFrom;

  CreateAcademicPeriodVersionDto._();

  factory CreateAcademicPeriodVersionDto([
    void updates(CreateAcademicPeriodVersionDtoBuilder b),
  ]) = _$CreateAcademicPeriodVersionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateAcademicPeriodVersionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateAcademicPeriodVersionDto> get serializer =>
      _$CreateAcademicPeriodVersionDtoSerializer();
}

class _$CreateAcademicPeriodVersionDtoSerializer
    implements PrimitiveSerializer<CreateAcademicPeriodVersionDto> {
  @override
  final Iterable<Type> types = const [
    CreateAcademicPeriodVersionDto,
    _$CreateAcademicPeriodVersionDto,
  ];

  @override
  final String wireName = r'CreateAcademicPeriodVersionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateAcademicPeriodVersionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'period_key';
    yield serializers.serialize(
      object.periodKey,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    if (object.model != null) {
      yield r'model';
      yield serializers.serialize(
        object.model,
        specifiedType: const FullType(CreateAcademicPeriodVersionDtoModelEnum),
      );
    }
    if (object.timezone != null) {
      yield r'timezone';
      yield serializers.serialize(
        object.timezone,
        specifiedType: const FullType(String),
      );
    }
    if (object.startDate != null) {
      yield r'start_date';
      yield serializers.serialize(
        object.startDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.endDate != null) {
      yield r'end_date';
      yield serializers.serialize(
        object.endDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.registrationStart != null) {
      yield r'registration_start';
      yield serializers.serialize(
        object.registrationStart,
        specifiedType: const FullType(String),
      );
    }
    if (object.registrationEnd != null) {
      yield r'registration_end';
      yield serializers.serialize(
        object.registrationEnd,
        specifiedType: const FullType(String),
      );
    }
    if (object.addDropEnd != null) {
      yield r'add_drop_end';
      yield serializers.serialize(
        object.addDropEnd,
        specifiedType: const FullType(String),
      );
    }
    if (object.midBreakStart != null) {
      yield r'mid_break_start';
      yield serializers.serialize(
        object.midBreakStart,
        specifiedType: const FullType(String),
      );
    }
    if (object.midBreakEnd != null) {
      yield r'mid_break_end';
      yield serializers.serialize(
        object.midBreakEnd,
        specifiedType: const FullType(String),
      );
    }
    if (object.examStart != null) {
      yield r'exam_start';
      yield serializers.serialize(
        object.examStart,
        specifiedType: const FullType(String),
      );
    }
    if (object.examEnd != null) {
      yield r'exam_end';
      yield serializers.serialize(
        object.examEnd,
        specifiedType: const FullType(String),
      );
    }
    if (object.resultPublicationDate != null) {
      yield r'result_publication_date';
      yield serializers.serialize(
        object.resultPublicationDate,
        specifiedType: const FullType(String),
      );
    }
    if (object.effectiveFrom != null) {
      yield r'effective_from';
      yield serializers.serialize(
        object.effectiveFrom,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateAcademicPeriodVersionDto object, {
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
    required CreateAcademicPeriodVersionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        case r'period_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.periodKey = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'model':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CreateAcademicPeriodVersionDtoModelEnum,
                    ),
                  )
                  as CreateAcademicPeriodVersionDtoModelEnum;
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
        case r'start_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.endDate = valueDes;
          break;
        case r'registration_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.registrationStart = valueDes;
          break;
        case r'registration_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.registrationEnd = valueDes;
          break;
        case r'add_drop_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.addDropEnd = valueDes;
          break;
        case r'mid_break_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.midBreakStart = valueDes;
          break;
        case r'mid_break_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.midBreakEnd = valueDes;
          break;
        case r'exam_start':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examStart = valueDes;
          break;
        case r'exam_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examEnd = valueDes;
          break;
        case r'result_publication_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resultPublicationDate = valueDes;
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.effectiveFrom = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateAcademicPeriodVersionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateAcademicPeriodVersionDtoBuilder();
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

class CreateAcademicPeriodVersionDtoModelEnum extends EnumClass {
  /// Selected period model; no default is applied
  @BuiltValueEnumConst(wireName: r'semester')
  static const CreateAcademicPeriodVersionDtoModelEnum semester =
      _$createAcademicPeriodVersionDtoModelEnum_semester;

  /// Selected period model; no default is applied
  @BuiltValueEnumConst(wireName: r'trimester')
  static const CreateAcademicPeriodVersionDtoModelEnum trimester =
      _$createAcademicPeriodVersionDtoModelEnum_trimester;

  /// Selected period model; no default is applied
  @BuiltValueEnumConst(wireName: r'block')
  static const CreateAcademicPeriodVersionDtoModelEnum block =
      _$createAcademicPeriodVersionDtoModelEnum_block;

  /// Selected period model; no default is applied
  @BuiltValueEnumConst(wireName: r'other')
  static const CreateAcademicPeriodVersionDtoModelEnum other =
      _$createAcademicPeriodVersionDtoModelEnum_other;

  static Serializer<CreateAcademicPeriodVersionDtoModelEnum> get serializer =>
      _$createAcademicPeriodVersionDtoModelEnumSerializer;

  const CreateAcademicPeriodVersionDtoModelEnum._(String name) : super(name);

  static BuiltSet<CreateAcademicPeriodVersionDtoModelEnum> get values =>
      _$createAcademicPeriodVersionDtoModelEnumValues;
  static CreateAcademicPeriodVersionDtoModelEnum valueOf(String name) =>
      _$createAcademicPeriodVersionDtoModelEnumValueOf(name);
}
