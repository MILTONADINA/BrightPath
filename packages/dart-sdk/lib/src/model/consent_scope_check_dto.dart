//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'consent_scope_check_dto.g.dart';

/// ConsentScopeCheckDto
///
/// Properties:
/// * [operation] - Catalogue id of the consent-dependent operation
/// * [subjectKind]
/// * [subjectRef]
@BuiltValue()
abstract class ConsentScopeCheckDto
    implements Built<ConsentScopeCheckDto, ConsentScopeCheckDtoBuilder> {
  /// Catalogue id of the consent-dependent operation
  @BuiltValueField(wireName: r'operation')
  String get operation;

  @BuiltValueField(wireName: r'subject_kind')
  ConsentScopeCheckDtoSubjectKindEnum get subjectKind;
  // enum subjectKindEnum {  USER,  STUDENT,  };

  @BuiltValueField(wireName: r'subject_ref')
  String get subjectRef;

  ConsentScopeCheckDto._();

  factory ConsentScopeCheckDto([void updates(ConsentScopeCheckDtoBuilder b)]) =
      _$ConsentScopeCheckDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConsentScopeCheckDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConsentScopeCheckDto> get serializer =>
      _$ConsentScopeCheckDtoSerializer();
}

class _$ConsentScopeCheckDtoSerializer
    implements PrimitiveSerializer<ConsentScopeCheckDto> {
  @override
  final Iterable<Type> types = const [
    ConsentScopeCheckDto,
    _$ConsentScopeCheckDto,
  ];

  @override
  final String wireName = r'ConsentScopeCheckDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConsentScopeCheckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'operation';
    yield serializers.serialize(
      object.operation,
      specifiedType: const FullType(String),
    );
    yield r'subject_kind';
    yield serializers.serialize(
      object.subjectKind,
      specifiedType: const FullType(ConsentScopeCheckDtoSubjectKindEnum),
    );
    yield r'subject_ref';
    yield serializers.serialize(
      object.subjectRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConsentScopeCheckDto object, {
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
    required ConsentScopeCheckDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'operation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.operation = valueDes;
          break;
        case r'subject_kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ConsentScopeCheckDtoSubjectKindEnum,
                    ),
                  )
                  as ConsentScopeCheckDtoSubjectKindEnum;
          result.subjectKind = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConsentScopeCheckDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConsentScopeCheckDtoBuilder();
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

class ConsentScopeCheckDtoSubjectKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'USER')
  static const ConsentScopeCheckDtoSubjectKindEnum USER =
      _$consentScopeCheckDtoSubjectKindEnum_USER;
  @BuiltValueEnumConst(wireName: r'STUDENT')
  static const ConsentScopeCheckDtoSubjectKindEnum STUDENT =
      _$consentScopeCheckDtoSubjectKindEnum_STUDENT;

  static Serializer<ConsentScopeCheckDtoSubjectKindEnum> get serializer =>
      _$consentScopeCheckDtoSubjectKindEnumSerializer;

  const ConsentScopeCheckDtoSubjectKindEnum._(String name) : super(name);

  static BuiltSet<ConsentScopeCheckDtoSubjectKindEnum> get values =>
      _$consentScopeCheckDtoSubjectKindEnumValues;
  static ConsentScopeCheckDtoSubjectKindEnum valueOf(String name) =>
      _$consentScopeCheckDtoSubjectKindEnumValueOf(name);
}
