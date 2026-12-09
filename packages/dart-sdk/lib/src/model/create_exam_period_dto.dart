//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'create_exam_period_dto.g.dart';

/// CreateExamPeriodDto
///
/// Properties:
/// * [semesterId] - Semester this period belongs to
/// * [name] - Period name
/// * [startDate] - Start date (YYYY-MM-DD)
/// * [endDate] - End date (YYYY-MM-DD)
/// * [status] - Lifecycle status on create; only draft (or legacy planned) is accepted and stored as draft
/// * [windowOpensAt] - Registration window opens (absolute instant, ISO 8601)
/// * [windowClosesAt] - Registration window closes (absolute instant, ISO 8601)
/// * [windowStartInclusive] - Opening instant is inside the window
/// * [windowEndInclusive] - Closing instant is inside the window
@BuiltValue()
abstract class CreateExamPeriodDto
    implements Built<CreateExamPeriodDto, CreateExamPeriodDtoBuilder> {
  /// Semester this period belongs to
  @BuiltValueField(wireName: r'semester_id')
  String get semesterId;

  /// Period name
  @BuiltValueField(wireName: r'name')
  String get name;

  /// Start date (YYYY-MM-DD)
  @BuiltValueField(wireName: r'start_date')
  String get startDate;

  /// End date (YYYY-MM-DD)
  @BuiltValueField(wireName: r'end_date')
  String get endDate;

  /// Lifecycle status on create; only draft (or legacy planned) is accepted and stored as draft
  @BuiltValueField(wireName: r'status')
  String? get status;

  /// Registration window opens (absolute instant, ISO 8601)
  @BuiltValueField(wireName: r'window_opens_at')
  String? get windowOpensAt;

  /// Registration window closes (absolute instant, ISO 8601)
  @BuiltValueField(wireName: r'window_closes_at')
  String? get windowClosesAt;

  /// Opening instant is inside the window
  @BuiltValueField(wireName: r'window_start_inclusive')
  bool? get windowStartInclusive;

  /// Closing instant is inside the window
  @BuiltValueField(wireName: r'window_end_inclusive')
  bool? get windowEndInclusive;

  CreateExamPeriodDto._();

  factory CreateExamPeriodDto([void updates(CreateExamPeriodDtoBuilder b)]) =
      _$CreateExamPeriodDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CreateExamPeriodDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CreateExamPeriodDto> get serializer =>
      _$CreateExamPeriodDtoSerializer();
}

class _$CreateExamPeriodDtoSerializer
    implements PrimitiveSerializer<CreateExamPeriodDto> {
  @override
  final Iterable<Type> types = const [
    CreateExamPeriodDto,
    _$CreateExamPeriodDto,
  ];

  @override
  final String wireName = r'CreateExamPeriodDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CreateExamPeriodDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'semester_id';
    yield serializers.serialize(
      object.semesterId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'start_date';
    yield serializers.serialize(
      object.startDate,
      specifiedType: const FullType(String),
    );
    yield r'end_date';
    yield serializers.serialize(
      object.endDate,
      specifiedType: const FullType(String),
    );
    if (object.status != null) {
      yield r'status';
      yield serializers.serialize(
        object.status,
        specifiedType: const FullType(String),
      );
    }
    if (object.windowOpensAt != null) {
      yield r'window_opens_at';
      yield serializers.serialize(
        object.windowOpensAt,
        specifiedType: const FullType(String),
      );
    }
    if (object.windowClosesAt != null) {
      yield r'window_closes_at';
      yield serializers.serialize(
        object.windowClosesAt,
        specifiedType: const FullType(String),
      );
    }
    if (object.windowStartInclusive != null) {
      yield r'window_start_inclusive';
      yield serializers.serialize(
        object.windowStartInclusive,
        specifiedType: const FullType(bool),
      );
    }
    if (object.windowEndInclusive != null) {
      yield r'window_end_inclusive';
      yield serializers.serialize(
        object.windowEndInclusive,
        specifiedType: const FullType(bool),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CreateExamPeriodDto object, {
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
    required CreateExamPeriodDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'semester_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.semesterId = valueDes;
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
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'window_opens_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.windowOpensAt = valueDes;
          break;
        case r'window_closes_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.windowClosesAt = valueDes;
          break;
        case r'window_start_inclusive':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.windowStartInclusive = valueDes;
          break;
        case r'window_end_inclusive':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.windowEndInclusive = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CreateExamPeriodDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CreateExamPeriodDtoBuilder();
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
