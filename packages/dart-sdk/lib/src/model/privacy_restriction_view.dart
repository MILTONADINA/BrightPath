//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/privacy_restriction_exception_view.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_restriction_view.g.dart';

/// PrivacyRestrictionView
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [caseId]
/// * [subjectRef]
/// * [purpose]
/// * [dataClasses]
/// * [exceptions]
/// * [effectiveFrom]
/// * [liftedAt]
/// * [liftReason]
/// * [version]
/// * [createdAt]
@BuiltValue()
abstract class PrivacyRestrictionView
    implements Built<PrivacyRestrictionView, PrivacyRestrictionViewBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  @BuiltValueField(wireName: r'case_id')
  String? get caseId;

  @BuiltValueField(wireName: r'subject_ref')
  String get subjectRef;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'data_classes')
  BuiltList<String> get dataClasses;

  @BuiltValueField(wireName: r'exceptions')
  BuiltList<PrivacyRestrictionExceptionView> get exceptions;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'lifted_at')
  DateTime? get liftedAt;

  @BuiltValueField(wireName: r'lift_reason')
  String? get liftReason;

  @BuiltValueField(wireName: r'version')
  int get version;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  PrivacyRestrictionView._();

  factory PrivacyRestrictionView([
    void updates(PrivacyRestrictionViewBuilder b),
  ]) = _$PrivacyRestrictionView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyRestrictionViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyRestrictionView> get serializer =>
      _$PrivacyRestrictionViewSerializer();
}

class _$PrivacyRestrictionViewSerializer
    implements PrimitiveSerializer<PrivacyRestrictionView> {
  @override
  final Iterable<Type> types = const [
    PrivacyRestrictionView,
    _$PrivacyRestrictionView,
  ];

  @override
  final String wireName = r'PrivacyRestrictionView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyRestrictionView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield object.organizationId == null
        ? null
        : serializers.serialize(
            object.organizationId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'case_id';
    yield object.caseId == null
        ? null
        : serializers.serialize(
            object.caseId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'subject_ref';
    yield serializers.serialize(
      object.subjectRef,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'data_classes';
    yield serializers.serialize(
      object.dataClasses,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'exceptions';
    yield serializers.serialize(
      object.exceptions,
      specifiedType: const FullType(BuiltList, [
        FullType(PrivacyRestrictionExceptionView),
      ]),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'lifted_at';
    yield object.liftedAt == null
        ? null
        : serializers.serialize(
            object.liftedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'lift_reason';
    yield object.liftReason == null
        ? null
        : serializers.serialize(
            object.liftReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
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
    PrivacyRestrictionView object, {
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
    required PrivacyRestrictionViewBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.organizationId = valueDes;
          break;
        case r'case_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.caseId = valueDes;
          break;
        case r'subject_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectRef = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'data_classes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.dataClasses.replace(valueDes);
          break;
        case r'exceptions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PrivacyRestrictionExceptionView),
                    ]),
                  )
                  as BuiltList<PrivacyRestrictionExceptionView>;
          result.exceptions.replace(valueDes);
          break;
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'lifted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.liftedAt = valueDes;
          break;
        case r'lift_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.liftReason = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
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
  PrivacyRestrictionView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyRestrictionViewBuilder();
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
