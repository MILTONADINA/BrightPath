//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_signal_field_dto.g.dart';

/// CohortProfilesSignalFieldDto
///
/// Properties:
/// * [name]
/// * [transform]
/// * [allowedValues] - Closed value set (required for CATEGORY)
@BuiltValue()
abstract class CohortProfilesSignalFieldDto
    implements
        Built<
          CohortProfilesSignalFieldDto,
          CohortProfilesSignalFieldDtoBuilder
        > {
  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'transform')
  CohortProfilesSignalFieldDtoTransformEnum get transform;
  // enum transformEnum {  OPAQUE_ID,  CATEGORY,  NUMBER,  BOOLEAN,  };

  /// Closed value set (required for CATEGORY)
  @BuiltValueField(wireName: r'allowed_values')
  BuiltList<String>? get allowedValues;

  CohortProfilesSignalFieldDto._();

  factory CohortProfilesSignalFieldDto([
    void updates(CohortProfilesSignalFieldDtoBuilder b),
  ]) = _$CohortProfilesSignalFieldDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesSignalFieldDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesSignalFieldDto> get serializer =>
      _$CohortProfilesSignalFieldDtoSerializer();
}

class _$CohortProfilesSignalFieldDtoSerializer
    implements PrimitiveSerializer<CohortProfilesSignalFieldDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesSignalFieldDto,
    _$CohortProfilesSignalFieldDto,
  ];

  @override
  final String wireName = r'CohortProfilesSignalFieldDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesSignalFieldDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'transform';
    yield serializers.serialize(
      object.transform,
      specifiedType: const FullType(CohortProfilesSignalFieldDtoTransformEnum),
    );
    if (object.allowedValues != null) {
      yield r'allowed_values';
      yield serializers.serialize(
        object.allowedValues,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesSignalFieldDto object, {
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
    required CohortProfilesSignalFieldDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'transform':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      CohortProfilesSignalFieldDtoTransformEnum,
                    ),
                  )
                  as CohortProfilesSignalFieldDtoTransformEnum;
          result.transform = valueDes;
          break;
        case r'allowed_values':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.allowedValues.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesSignalFieldDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesSignalFieldDtoBuilder();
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

class CohortProfilesSignalFieldDtoTransformEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'OPAQUE_ID')
  static const CohortProfilesSignalFieldDtoTransformEnum OPAQUE_ID =
      _$cohortProfilesSignalFieldDtoTransformEnum_OPAQUE_ID;
  @BuiltValueEnumConst(wireName: r'CATEGORY')
  static const CohortProfilesSignalFieldDtoTransformEnum CATEGORY =
      _$cohortProfilesSignalFieldDtoTransformEnum_CATEGORY;
  @BuiltValueEnumConst(wireName: r'NUMBER')
  static const CohortProfilesSignalFieldDtoTransformEnum NUMBER =
      _$cohortProfilesSignalFieldDtoTransformEnum_NUMBER;
  @BuiltValueEnumConst(wireName: r'BOOLEAN')
  static const CohortProfilesSignalFieldDtoTransformEnum BOOLEAN =
      _$cohortProfilesSignalFieldDtoTransformEnum_BOOLEAN;

  static Serializer<CohortProfilesSignalFieldDtoTransformEnum> get serializer =>
      _$cohortProfilesSignalFieldDtoTransformEnumSerializer;

  const CohortProfilesSignalFieldDtoTransformEnum._(String name) : super(name);

  static BuiltSet<CohortProfilesSignalFieldDtoTransformEnum> get values =>
      _$cohortProfilesSignalFieldDtoTransformEnumValues;
  static CohortProfilesSignalFieldDtoTransformEnum valueOf(String name) =>
      _$cohortProfilesSignalFieldDtoTransformEnumValueOf(name);
}
