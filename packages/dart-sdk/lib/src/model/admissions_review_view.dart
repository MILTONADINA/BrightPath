//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_review_view.g.dart';

/// AdmissionsReviewView
///
/// Properties:
/// * [id]
/// * [applicationId]
/// * [reviewState]
/// * [sourceVersions] - Evidence and policy versions the review read
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class AdmissionsReviewView
    implements Built<AdmissionsReviewView, AdmissionsReviewViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'application_id')
  String get applicationId;

  @BuiltValueField(wireName: r'review_state')
  AdmissionsReviewViewReviewStateEnum get reviewState;
  // enum reviewStateEnum {  IN_REVIEW,  READY_FOR_DECISION,  };

  /// Evidence and policy versions the review read
  @BuiltValueField(wireName: r'source_versions')
  BuiltMap<String, JsonObject?> get sourceVersions;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AdmissionsReviewView._();

  factory AdmissionsReviewView([void updates(AdmissionsReviewViewBuilder b)]) =
      _$AdmissionsReviewView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsReviewViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsReviewView> get serializer =>
      _$AdmissionsReviewViewSerializer();
}

class _$AdmissionsReviewViewSerializer
    implements PrimitiveSerializer<AdmissionsReviewView> {
  @override
  final Iterable<Type> types = const [
    AdmissionsReviewView,
    _$AdmissionsReviewView,
  ];

  @override
  final String wireName = r'AdmissionsReviewView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsReviewView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'application_id';
    yield serializers.serialize(
      object.applicationId,
      specifiedType: const FullType(String),
    );
    yield r'review_state';
    yield serializers.serialize(
      object.reviewState,
      specifiedType: const FullType(AdmissionsReviewViewReviewStateEnum),
    );
    yield r'source_versions';
    yield serializers.serialize(
      object.sourceVersions,
      specifiedType: const FullType(BuiltMap, [
        FullType(String),
        FullType.nullable(JsonObject),
      ]),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsReviewView object, {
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
    required AdmissionsReviewViewBuilder result,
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
        case r'application_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicationId = valueDes;
          break;
        case r'review_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsReviewViewReviewStateEnum,
                    ),
                  )
                  as AdmissionsReviewViewReviewStateEnum;
          result.reviewState = valueDes;
          break;
        case r'source_versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltMap, [
                      FullType(String),
                      FullType.nullable(JsonObject),
                    ]),
                  )
                  as BuiltMap<String, JsonObject?>;
          result.sourceVersions.replace(valueDes);
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsReviewView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsReviewViewBuilder();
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

class AdmissionsReviewViewReviewStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'IN_REVIEW')
  static const AdmissionsReviewViewReviewStateEnum IN_REVIEW =
      _$admissionsReviewViewReviewStateEnum_IN_REVIEW;
  @BuiltValueEnumConst(wireName: r'READY_FOR_DECISION')
  static const AdmissionsReviewViewReviewStateEnum READY_FOR_DECISION =
      _$admissionsReviewViewReviewStateEnum_READY_FOR_DECISION;

  static Serializer<AdmissionsReviewViewReviewStateEnum> get serializer =>
      _$admissionsReviewViewReviewStateEnumSerializer;

  const AdmissionsReviewViewReviewStateEnum._(String name) : super(name);

  static BuiltSet<AdmissionsReviewViewReviewStateEnum> get values =>
      _$admissionsReviewViewReviewStateEnumValues;
  static AdmissionsReviewViewReviewStateEnum valueOf(String name) =>
      _$admissionsReviewViewReviewStateEnumValueOf(name);
}
