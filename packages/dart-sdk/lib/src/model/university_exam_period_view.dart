//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_period_view.g.dart';

/// UniversityExamPeriodView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [semesterId]
/// * [name]
/// * [startDate] - Date-only column, sent as the UTC-midnight instant
/// * [endDate] - Date-only column, sent as the UTC-midnight instant
/// * [status]
/// * [version]
/// * [periodKey]
/// * [windowOpensAt]
/// * [windowClosesAt]
/// * [windowStartInclusive]
/// * [windowEndInclusive]
/// * [publishedAt]
/// * [supersededAt]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class UniversityExamPeriodView
    implements
        Built<UniversityExamPeriodView, UniversityExamPeriodViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'semester_id')
  String? get semesterId;

  @BuiltValueField(wireName: r'name')
  String get name;

  /// Date-only column, sent as the UTC-midnight instant
  @BuiltValueField(wireName: r'start_date')
  DateTime? get startDate;

  /// Date-only column, sent as the UTC-midnight instant
  @BuiltValueField(wireName: r'end_date')
  DateTime? get endDate;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'period_key')
  String get periodKey;

  @BuiltValueField(wireName: r'window_opens_at')
  DateTime? get windowOpensAt;

  @BuiltValueField(wireName: r'window_closes_at')
  DateTime? get windowClosesAt;

  @BuiltValueField(wireName: r'window_start_inclusive')
  bool get windowStartInclusive;

  @BuiltValueField(wireName: r'window_end_inclusive')
  bool get windowEndInclusive;

  @BuiltValueField(wireName: r'published_at')
  DateTime? get publishedAt;

  @BuiltValueField(wireName: r'superseded_at')
  DateTime? get supersededAt;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  UniversityExamPeriodView._();

  factory UniversityExamPeriodView([
    void updates(UniversityExamPeriodViewBuilder b),
  ]) = _$UniversityExamPeriodView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamPeriodViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamPeriodView> get serializer =>
      _$UniversityExamPeriodViewSerializer();
}

class _$UniversityExamPeriodViewSerializer
    implements PrimitiveSerializer<UniversityExamPeriodView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamPeriodView,
    _$UniversityExamPeriodView,
  ];

  @override
  final String wireName = r'UniversityExamPeriodView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamPeriodView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'semester_id';
    yield object.semesterId == null
        ? null
        : serializers.serialize(
            object.semesterId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'start_date';
    yield object.startDate == null
        ? null
        : serializers.serialize(
            object.startDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'end_date';
    yield object.endDate == null
        ? null
        : serializers.serialize(
            object.endDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
    );
    yield r'period_key';
    yield serializers.serialize(
      object.periodKey,
      specifiedType: const FullType(String),
    );
    yield r'window_opens_at';
    yield object.windowOpensAt == null
        ? null
        : serializers.serialize(
            object.windowOpensAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'window_closes_at';
    yield object.windowClosesAt == null
        ? null
        : serializers.serialize(
            object.windowClosesAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'window_start_inclusive';
    yield serializers.serialize(
      object.windowStartInclusive,
      specifiedType: const FullType(bool),
    );
    yield r'window_end_inclusive';
    yield serializers.serialize(
      object.windowEndInclusive,
      specifiedType: const FullType(bool),
    );
    yield r'published_at';
    yield object.publishedAt == null
        ? null
        : serializers.serialize(
            object.publishedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'superseded_at';
    yield object.supersededAt == null
        ? null
        : serializers.serialize(
            object.supersededAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamPeriodView object, {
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
    required UniversityExamPeriodViewBuilder result,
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
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'semester_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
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
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.startDate = valueDes;
          break;
        case r'end_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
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
        case r'window_opens_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.windowOpensAt = valueDes;
          break;
        case r'window_closes_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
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
        case r'published_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.publishedAt = valueDes;
          break;
        case r'superseded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.supersededAt = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamPeriodView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamPeriodViewBuilder();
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
