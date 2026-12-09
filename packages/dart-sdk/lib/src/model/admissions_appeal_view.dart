//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_appeal_view.g.dart';

/// AdmissionsAppealView
///
/// Properties:
/// * [id]
/// * [applicationId]
/// * [decisionId]
/// * [appealState]
/// * [resolution]
/// * [resolvedAt]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class AdmissionsAppealView
    implements Built<AdmissionsAppealView, AdmissionsAppealViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'application_id')
  String get applicationId;

  @BuiltValueField(wireName: r'decision_id')
  String get decisionId;

  @BuiltValueField(wireName: r'appeal_state')
  AdmissionsAppealViewAppealStateEnum get appealState;
  // enum appealStateEnum {  PENDING,  RESOLVED,  };

  @BuiltValueField(wireName: r'resolution')
  AdmissionsAppealViewResolutionEnum? get resolution;
  // enum resolutionEnum {  CONFIRMED,  REFERRED,  };

  @BuiltValueField(wireName: r'resolved_at')
  DateTime? get resolvedAt;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AdmissionsAppealView._();

  factory AdmissionsAppealView([void updates(AdmissionsAppealViewBuilder b)]) =
      _$AdmissionsAppealView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsAppealViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsAppealView> get serializer =>
      _$AdmissionsAppealViewSerializer();
}

class _$AdmissionsAppealViewSerializer
    implements PrimitiveSerializer<AdmissionsAppealView> {
  @override
  final Iterable<Type> types = const [
    AdmissionsAppealView,
    _$AdmissionsAppealView,
  ];

  @override
  final String wireName = r'AdmissionsAppealView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsAppealView object, {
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
    yield r'decision_id';
    yield serializers.serialize(
      object.decisionId,
      specifiedType: const FullType(String),
    );
    yield r'appeal_state';
    yield serializers.serialize(
      object.appealState,
      specifiedType: const FullType(AdmissionsAppealViewAppealStateEnum),
    );
    yield r'resolution';
    yield object.resolution == null
        ? null
        : serializers.serialize(
            object.resolution,
            specifiedType: const FullType.nullable(
              AdmissionsAppealViewResolutionEnum,
            ),
          );
    yield r'resolved_at';
    yield object.resolvedAt == null
        ? null
        : serializers.serialize(
            object.resolvedAt,
            specifiedType: const FullType.nullable(DateTime),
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
    AdmissionsAppealView object, {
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
    required AdmissionsAppealViewBuilder result,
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
        case r'decision_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.decisionId = valueDes;
          break;
        case r'appeal_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsAppealViewAppealStateEnum,
                    ),
                  )
                  as AdmissionsAppealViewAppealStateEnum;
          result.appealState = valueDes;
          break;
        case r'resolution':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AdmissionsAppealViewResolutionEnum,
                    ),
                  )
                  as AdmissionsAppealViewResolutionEnum?;
          if (valueDes == null) continue;
          result.resolution = valueDes;
          break;
        case r'resolved_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.resolvedAt = valueDes;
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
  AdmissionsAppealView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsAppealViewBuilder();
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

class AdmissionsAppealViewAppealStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'PENDING')
  static const AdmissionsAppealViewAppealStateEnum PENDING =
      _$admissionsAppealViewAppealStateEnum_PENDING;
  @BuiltValueEnumConst(wireName: r'RESOLVED')
  static const AdmissionsAppealViewAppealStateEnum RESOLVED =
      _$admissionsAppealViewAppealStateEnum_RESOLVED;

  static Serializer<AdmissionsAppealViewAppealStateEnum> get serializer =>
      _$admissionsAppealViewAppealStateEnumSerializer;

  const AdmissionsAppealViewAppealStateEnum._(String name) : super(name);

  static BuiltSet<AdmissionsAppealViewAppealStateEnum> get values =>
      _$admissionsAppealViewAppealStateEnumValues;
  static AdmissionsAppealViewAppealStateEnum valueOf(String name) =>
      _$admissionsAppealViewAppealStateEnumValueOf(name);
}

class AdmissionsAppealViewResolutionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'CONFIRMED')
  static const AdmissionsAppealViewResolutionEnum CONFIRMED =
      _$admissionsAppealViewResolutionEnum_CONFIRMED;
  @BuiltValueEnumConst(wireName: r'REFERRED')
  static const AdmissionsAppealViewResolutionEnum REFERRED =
      _$admissionsAppealViewResolutionEnum_REFERRED;

  static Serializer<AdmissionsAppealViewResolutionEnum> get serializer =>
      _$admissionsAppealViewResolutionEnumSerializer;

  const AdmissionsAppealViewResolutionEnum._(String name) : super(name);

  static BuiltSet<AdmissionsAppealViewResolutionEnum> get values =>
      _$admissionsAppealViewResolutionEnumValues;
  static AdmissionsAppealViewResolutionEnum valueOf(String name) =>
      _$admissionsAppealViewResolutionEnumValueOf(name);
}
