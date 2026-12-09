//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_view_manifest_entry_view.g.dart';

/// UniversityExamViewManifestEntryView
///
/// Properties:
/// * [viewKey]
/// * [mode]
/// * [reason]
/// * [policyVersion]
/// * [maxStaleSeconds]
/// * [expiresAt]
@BuiltValue()
abstract class UniversityExamViewManifestEntryView
    implements
        Built<
          UniversityExamViewManifestEntryView,
          UniversityExamViewManifestEntryViewBuilder
        > {
  @BuiltValueField(wireName: r'view_key')
  UniversityExamViewManifestEntryViewViewKeyEnum get viewKey;
  // enum viewKeyEnum {  exam_periods,  exam_timetable,  };

  @BuiltValueField(wireName: r'mode')
  UniversityExamViewManifestEntryViewModeEnum get mode;
  // enum modeEnum {  cached,  connected_only,  };

  @BuiltValueField(wireName: r'reason')
  UniversityExamViewManifestEntryViewReasonEnum get reason;
  // enum reasonEnum {  POLICY_ENABLED,  NO_CACHE_POLICY,  CACHE_DISABLED,  };

  @BuiltValueField(wireName: r'policy_version')
  int? get policyVersion;

  @BuiltValueField(wireName: r'max_stale_seconds')
  int? get maxStaleSeconds;

  @BuiltValueField(wireName: r'expires_at')
  DateTime? get expiresAt;

  UniversityExamViewManifestEntryView._();

  factory UniversityExamViewManifestEntryView([
    void updates(UniversityExamViewManifestEntryViewBuilder b),
  ]) = _$UniversityExamViewManifestEntryView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamViewManifestEntryViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamViewManifestEntryView> get serializer =>
      _$UniversityExamViewManifestEntryViewSerializer();
}

class _$UniversityExamViewManifestEntryViewSerializer
    implements PrimitiveSerializer<UniversityExamViewManifestEntryView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamViewManifestEntryView,
    _$UniversityExamViewManifestEntryView,
  ];

  @override
  final String wireName = r'UniversityExamViewManifestEntryView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamViewManifestEntryView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'view_key';
    yield serializers.serialize(
      object.viewKey,
      specifiedType: const FullType(
        UniversityExamViewManifestEntryViewViewKeyEnum,
      ),
    );
    yield r'mode';
    yield serializers.serialize(
      object.mode,
      specifiedType: const FullType(
        UniversityExamViewManifestEntryViewModeEnum,
      ),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(
        UniversityExamViewManifestEntryViewReasonEnum,
      ),
    );
    yield r'policy_version';
    yield object.policyVersion == null
        ? null
        : serializers.serialize(
            object.policyVersion,
            specifiedType: const FullType.nullable(int),
          );
    yield r'max_stale_seconds';
    yield object.maxStaleSeconds == null
        ? null
        : serializers.serialize(
            object.maxStaleSeconds,
            specifiedType: const FullType.nullable(int),
          );
    yield r'expires_at';
    yield object.expiresAt == null
        ? null
        : serializers.serialize(
            object.expiresAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamViewManifestEntryView object, {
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
    required UniversityExamViewManifestEntryViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'view_key':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityExamViewManifestEntryViewViewKeyEnum,
                    ),
                  )
                  as UniversityExamViewManifestEntryViewViewKeyEnum;
          result.viewKey = valueDes;
          break;
        case r'mode':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityExamViewManifestEntryViewModeEnum,
                    ),
                  )
                  as UniversityExamViewManifestEntryViewModeEnum;
          result.mode = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityExamViewManifestEntryViewReasonEnum,
                    ),
                  )
                  as UniversityExamViewManifestEntryViewReasonEnum;
          result.reason = valueDes;
          break;
        case r'policy_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.policyVersion = valueDes;
          break;
        case r'max_stale_seconds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(int),
                  )
                  as int?;
          if (valueDes == null) continue;
          result.maxStaleSeconds = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamViewManifestEntryView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamViewManifestEntryViewBuilder();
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

class UniversityExamViewManifestEntryViewViewKeyEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'exam_periods')
  static const UniversityExamViewManifestEntryViewViewKeyEnum examPeriods =
      _$universityExamViewManifestEntryViewViewKeyEnum_examPeriods;
  @BuiltValueEnumConst(wireName: r'exam_timetable')
  static const UniversityExamViewManifestEntryViewViewKeyEnum examTimetable =
      _$universityExamViewManifestEntryViewViewKeyEnum_examTimetable;

  static Serializer<UniversityExamViewManifestEntryViewViewKeyEnum>
  get serializer => _$universityExamViewManifestEntryViewViewKeyEnumSerializer;

  const UniversityExamViewManifestEntryViewViewKeyEnum._(String name)
    : super(name);

  static BuiltSet<UniversityExamViewManifestEntryViewViewKeyEnum> get values =>
      _$universityExamViewManifestEntryViewViewKeyEnumValues;
  static UniversityExamViewManifestEntryViewViewKeyEnum valueOf(String name) =>
      _$universityExamViewManifestEntryViewViewKeyEnumValueOf(name);
}

class UniversityExamViewManifestEntryViewModeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'cached')
  static const UniversityExamViewManifestEntryViewModeEnum cached =
      _$universityExamViewManifestEntryViewModeEnum_cached;
  @BuiltValueEnumConst(wireName: r'connected_only')
  static const UniversityExamViewManifestEntryViewModeEnum connectedOnly =
      _$universityExamViewManifestEntryViewModeEnum_connectedOnly;

  static Serializer<UniversityExamViewManifestEntryViewModeEnum>
  get serializer => _$universityExamViewManifestEntryViewModeEnumSerializer;

  const UniversityExamViewManifestEntryViewModeEnum._(String name)
    : super(name);

  static BuiltSet<UniversityExamViewManifestEntryViewModeEnum> get values =>
      _$universityExamViewManifestEntryViewModeEnumValues;
  static UniversityExamViewManifestEntryViewModeEnum valueOf(String name) =>
      _$universityExamViewManifestEntryViewModeEnumValueOf(name);
}

class UniversityExamViewManifestEntryViewReasonEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'POLICY_ENABLED')
  static const UniversityExamViewManifestEntryViewReasonEnum POLICY_ENABLED =
      _$universityExamViewManifestEntryViewReasonEnum_POLICY_ENABLED;
  @BuiltValueEnumConst(wireName: r'NO_CACHE_POLICY')
  static const UniversityExamViewManifestEntryViewReasonEnum NO_CACHE_POLICY =
      _$universityExamViewManifestEntryViewReasonEnum_NO_CACHE_POLICY;
  @BuiltValueEnumConst(wireName: r'CACHE_DISABLED')
  static const UniversityExamViewManifestEntryViewReasonEnum CACHE_DISABLED =
      _$universityExamViewManifestEntryViewReasonEnum_CACHE_DISABLED;

  static Serializer<UniversityExamViewManifestEntryViewReasonEnum>
  get serializer => _$universityExamViewManifestEntryViewReasonEnumSerializer;

  const UniversityExamViewManifestEntryViewReasonEnum._(String name)
    : super(name);

  static BuiltSet<UniversityExamViewManifestEntryViewReasonEnum> get values =>
      _$universityExamViewManifestEntryViewReasonEnumValues;
  static UniversityExamViewManifestEntryViewReasonEnum valueOf(String name) =>
      _$universityExamViewManifestEntryViewReasonEnumValueOf(name);
}
