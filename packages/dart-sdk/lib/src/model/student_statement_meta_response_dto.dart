//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/statement_coverage_response_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/statement_authorization_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'student_statement_meta_response_dto.g.dart';

/// StudentStatementMetaResponseDto
///
/// Properties:
/// * [invoiceCount]
/// * [paymentCount]
/// * [complete]
/// * [generatedAt]
/// * [asOf] - The single as-of point the cohort was read at (equals generatedAt)
/// * [cohortId] - Order-independent digest of tenant, student, authorization scope and row ids
/// * [sourceVersion] - SHA-256 digest of the exact invoice and payment rows read
/// * [currencies]
/// * [coverage]
/// * [authorization]
@BuiltValue()
abstract class StudentStatementMetaResponseDto
    implements
        Built<
          StudentStatementMetaResponseDto,
          StudentStatementMetaResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'invoiceCount')
  int get invoiceCount;

  @BuiltValueField(wireName: r'paymentCount')
  int get paymentCount;

  @BuiltValueField(wireName: r'complete')
  bool get complete;

  @BuiltValueField(wireName: r'generatedAt')
  DateTime get generatedAt;

  /// The single as-of point the cohort was read at (equals generatedAt)
  @BuiltValueField(wireName: r'asOf')
  DateTime get asOf;

  /// Order-independent digest of tenant, student, authorization scope and row ids
  @BuiltValueField(wireName: r'cohortId')
  String get cohortId;

  /// SHA-256 digest of the exact invoice and payment rows read
  @BuiltValueField(wireName: r'sourceVersion')
  String get sourceVersion;

  @BuiltValueField(wireName: r'currencies')
  BuiltList<String> get currencies;

  @BuiltValueField(wireName: r'coverage')
  StatementCoverageResponseDto get coverage;

  @BuiltValueField(wireName: r'authorization')
  StatementAuthorizationResponseDto get authorization;

  StudentStatementMetaResponseDto._();

  factory StudentStatementMetaResponseDto([
    void updates(StudentStatementMetaResponseDtoBuilder b),
  ]) = _$StudentStatementMetaResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StudentStatementMetaResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StudentStatementMetaResponseDto> get serializer =>
      _$StudentStatementMetaResponseDtoSerializer();
}

class _$StudentStatementMetaResponseDtoSerializer
    implements PrimitiveSerializer<StudentStatementMetaResponseDto> {
  @override
  final Iterable<Type> types = const [
    StudentStatementMetaResponseDto,
    _$StudentStatementMetaResponseDto,
  ];

  @override
  final String wireName = r'StudentStatementMetaResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StudentStatementMetaResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'invoiceCount';
    yield serializers.serialize(
      object.invoiceCount,
      specifiedType: const FullType(int),
    );
    yield r'paymentCount';
    yield serializers.serialize(
      object.paymentCount,
      specifiedType: const FullType(int),
    );
    yield r'complete';
    yield serializers.serialize(
      object.complete,
      specifiedType: const FullType(bool),
    );
    yield r'generatedAt';
    yield serializers.serialize(
      object.generatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'asOf';
    yield serializers.serialize(
      object.asOf,
      specifiedType: const FullType(DateTime),
    );
    yield r'cohortId';
    yield serializers.serialize(
      object.cohortId,
      specifiedType: const FullType(String),
    );
    yield r'sourceVersion';
    yield serializers.serialize(
      object.sourceVersion,
      specifiedType: const FullType(String),
    );
    yield r'currencies';
    yield serializers.serialize(
      object.currencies,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    yield r'coverage';
    yield serializers.serialize(
      object.coverage,
      specifiedType: const FullType(StatementCoverageResponseDto),
    );
    yield r'authorization';
    yield serializers.serialize(
      object.authorization,
      specifiedType: const FullType(StatementAuthorizationResponseDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StudentStatementMetaResponseDto object, {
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
    required StudentStatementMetaResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'invoiceCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.invoiceCount = valueDes;
          break;
        case r'paymentCount':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.paymentCount = valueDes;
          break;
        case r'complete':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.complete = valueDes;
          break;
        case r'generatedAt':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.generatedAt = valueDes;
          break;
        case r'asOf':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.asOf = valueDes;
          break;
        case r'cohortId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.cohortId = valueDes;
          break;
        case r'sourceVersion':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.sourceVersion = valueDes;
          break;
        case r'currencies':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.currencies.replace(valueDes);
          break;
        case r'coverage':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(StatementCoverageResponseDto),
                  )
                  as StatementCoverageResponseDto;
          result.coverage.replace(valueDes);
          break;
        case r'authorization':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      StatementAuthorizationResponseDto,
                    ),
                  )
                  as StatementAuthorizationResponseDto;
          result.authorization.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StudentStatementMetaResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StudentStatementMetaResponseDtoBuilder();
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
