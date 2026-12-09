//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_correction_view.g.dart';

/// AdmissionsCorrectionView
///
/// Properties:
/// * [id]
/// * [applicationId]
/// * [correctionVersion]
/// * [baseVersion]
/// * [correctionKind]
/// * [reason]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class AdmissionsCorrectionView
    implements
        Built<AdmissionsCorrectionView, AdmissionsCorrectionViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'application_id')
  String get applicationId;

  @BuiltValueField(wireName: r'correction_version')
  int get correctionVersion;

  @BuiltValueField(wireName: r'base_version')
  int get baseVersion;

  @BuiltValueField(wireName: r'correction_kind')
  AdmissionsCorrectionViewCorrectionKindEnum get correctionKind;
  // enum correctionKindEnum {  EVIDENCE_CHANGED,  IDENTITY_MISTAKEN,  };

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AdmissionsCorrectionView._();

  factory AdmissionsCorrectionView([
    void updates(AdmissionsCorrectionViewBuilder b),
  ]) = _$AdmissionsCorrectionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsCorrectionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsCorrectionView> get serializer =>
      _$AdmissionsCorrectionViewSerializer();
}

class _$AdmissionsCorrectionViewSerializer
    implements PrimitiveSerializer<AdmissionsCorrectionView> {
  @override
  final Iterable<Type> types = const [
    AdmissionsCorrectionView,
    _$AdmissionsCorrectionView,
  ];

  @override
  final String wireName = r'AdmissionsCorrectionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsCorrectionView object, {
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
    yield r'correction_version';
    yield serializers.serialize(
      object.correctionVersion,
      specifiedType: const FullType(int),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(int),
    );
    yield r'correction_kind';
    yield serializers.serialize(
      object.correctionKind,
      specifiedType: const FullType(AdmissionsCorrectionViewCorrectionKindEnum),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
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
    AdmissionsCorrectionView object, {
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
    required AdmissionsCorrectionViewBuilder result,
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
        case r'correction_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.correctionVersion = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.baseVersion = valueDes;
          break;
        case r'correction_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsCorrectionViewCorrectionKindEnum,
                    ),
                  )
                  as AdmissionsCorrectionViewCorrectionKindEnum;
          result.correctionKind = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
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
  AdmissionsCorrectionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsCorrectionViewBuilder();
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

class AdmissionsCorrectionViewCorrectionKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'EVIDENCE_CHANGED')
  static const AdmissionsCorrectionViewCorrectionKindEnum EVIDENCE_CHANGED =
      _$admissionsCorrectionViewCorrectionKindEnum_EVIDENCE_CHANGED;
  @BuiltValueEnumConst(wireName: r'IDENTITY_MISTAKEN')
  static const AdmissionsCorrectionViewCorrectionKindEnum IDENTITY_MISTAKEN =
      _$admissionsCorrectionViewCorrectionKindEnum_IDENTITY_MISTAKEN;

  static Serializer<AdmissionsCorrectionViewCorrectionKindEnum>
  get serializer => _$admissionsCorrectionViewCorrectionKindEnumSerializer;

  const AdmissionsCorrectionViewCorrectionKindEnum._(String name) : super(name);

  static BuiltSet<AdmissionsCorrectionViewCorrectionKindEnum> get values =>
      _$admissionsCorrectionViewCorrectionKindEnumValues;
  static AdmissionsCorrectionViewCorrectionKindEnum valueOf(String name) =>
      _$admissionsCorrectionViewCorrectionKindEnumValueOf(name);
}
