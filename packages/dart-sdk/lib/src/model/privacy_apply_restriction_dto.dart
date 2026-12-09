//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/privacy_restriction_exception_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_apply_restriction_dto.g.dart';

/// PrivacyApplyRestrictionDto
///
/// Properties:
/// * [intentId]
/// * [caseId] - Rights case this restriction fulfils
/// * [subjectRef]
/// * [purpose]
/// * [dataClasses]
/// * [effectiveFrom] - Effective boundary; defaults to now
/// * [exceptions]
/// * [organizationId]
@BuiltValue()
abstract class PrivacyApplyRestrictionDto
    implements
        Built<PrivacyApplyRestrictionDto, PrivacyApplyRestrictionDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Rights case this restriction fulfils
  @BuiltValueField(wireName: r'case_id')
  String? get caseId;

  @BuiltValueField(wireName: r'subject_ref')
  String get subjectRef;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'data_classes')
  BuiltList<String> get dataClasses;

  /// Effective boundary; defaults to now
  @BuiltValueField(wireName: r'effective_from')
  DateTime? get effectiveFrom;

  @BuiltValueField(wireName: r'exceptions')
  BuiltList<PrivacyRestrictionExceptionDto>? get exceptions;

  @BuiltValueField(wireName: r'organization_id')
  String? get organizationId;

  PrivacyApplyRestrictionDto._();

  factory PrivacyApplyRestrictionDto([
    void updates(PrivacyApplyRestrictionDtoBuilder b),
  ]) = _$PrivacyApplyRestrictionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyApplyRestrictionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyApplyRestrictionDto> get serializer =>
      _$PrivacyApplyRestrictionDtoSerializer();
}

class _$PrivacyApplyRestrictionDtoSerializer
    implements PrimitiveSerializer<PrivacyApplyRestrictionDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyApplyRestrictionDto,
    _$PrivacyApplyRestrictionDto,
  ];

  @override
  final String wireName = r'PrivacyApplyRestrictionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyApplyRestrictionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    if (object.caseId != null) {
      yield r'case_id';
      yield serializers.serialize(
        object.caseId,
        specifiedType: const FullType(String),
      );
    }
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
    if (object.effectiveFrom != null) {
      yield r'effective_from';
      yield serializers.serialize(
        object.effectiveFrom,
        specifiedType: const FullType(DateTime),
      );
    }
    if (object.exceptions != null) {
      yield r'exceptions';
      yield serializers.serialize(
        object.exceptions,
        specifiedType: const FullType(BuiltList, [
          FullType(PrivacyRestrictionExceptionDto),
        ]),
      );
    }
    if (object.organizationId != null) {
      yield r'organization_id';
      yield serializers.serialize(
        object.organizationId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyApplyRestrictionDto object, {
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
    required PrivacyApplyRestrictionDtoBuilder result,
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
        case r'case_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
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
        case r'effective_from':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'exceptions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PrivacyRestrictionExceptionDto),
                    ]),
                  )
                  as BuiltList<PrivacyRestrictionExceptionDto>;
          result.exceptions.replace(valueDes);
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyApplyRestrictionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyApplyRestrictionDtoBuilder();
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
