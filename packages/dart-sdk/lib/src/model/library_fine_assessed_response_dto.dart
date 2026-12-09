//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/library_fine_obligation_dto.dart';
import 'package:brightpath_api/src/model/library_borrowing_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_fine_assessed_response_dto.g.dart';

/// LibraryFineAssessedResponseDto
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [borrowingId]
/// * [studentId]
/// * [fineType]
/// * [amount] - Exact decimal fine amount; never a JSON number
/// * [daysOverdue]
/// * [status]
/// * [paidDate]
/// * [waivedBy]
/// * [waivedReason]
/// * [notes]
/// * [createdAt]
/// * [updatedAt]
/// * [libraryBorrowings]
/// * [obligation]
@BuiltValue()
abstract class LibraryFineAssessedResponseDto
    implements
        Built<
          LibraryFineAssessedResponseDto,
          LibraryFineAssessedResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'borrowing_id')
  String get borrowingId;

  @BuiltValueField(wireName: r'student_id')
  String get studentId;

  @BuiltValueField(wireName: r'fine_type')
  String get fineType;

  /// Exact decimal fine amount; never a JSON number
  @BuiltValueField(wireName: r'amount')
  String get amount;

  @BuiltValueField(wireName: r'days_overdue')
  num? get daysOverdue;

  @BuiltValueField(wireName: r'status')
  String? get status;

  @BuiltValueField(wireName: r'paid_date')
  DateTime? get paidDate;

  @BuiltValueField(wireName: r'waived_by')
  String? get waivedBy;

  @BuiltValueField(wireName: r'waived_reason')
  String? get waivedReason;

  @BuiltValueField(wireName: r'notes')
  String? get notes;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'library_borrowings')
  LibraryBorrowingResponseDto? get libraryBorrowings;

  @BuiltValueField(wireName: r'obligation')
  LibraryFineObligationDto? get obligation;

  LibraryFineAssessedResponseDto._();

  factory LibraryFineAssessedResponseDto([
    void updates(LibraryFineAssessedResponseDtoBuilder b),
  ]) = _$LibraryFineAssessedResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryFineAssessedResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryFineAssessedResponseDto> get serializer =>
      _$LibraryFineAssessedResponseDtoSerializer();
}

class _$LibraryFineAssessedResponseDtoSerializer
    implements PrimitiveSerializer<LibraryFineAssessedResponseDto> {
  @override
  final Iterable<Type> types = const [
    LibraryFineAssessedResponseDto,
    _$LibraryFineAssessedResponseDto,
  ];

  @override
  final String wireName = r'LibraryFineAssessedResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryFineAssessedResponseDto object, {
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
    yield r'borrowing_id';
    yield serializers.serialize(
      object.borrowingId,
      specifiedType: const FullType(String),
    );
    yield r'student_id';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'fine_type';
    yield serializers.serialize(
      object.fineType,
      specifiedType: const FullType(String),
    );
    yield r'amount';
    yield serializers.serialize(
      object.amount,
      specifiedType: const FullType(String),
    );
    yield r'days_overdue';
    yield object.daysOverdue == null
        ? null
        : serializers.serialize(
            object.daysOverdue,
            specifiedType: const FullType.nullable(num),
          );
    yield r'status';
    yield object.status == null
        ? null
        : serializers.serialize(
            object.status,
            specifiedType: const FullType.nullable(String),
          );
    yield r'paid_date';
    yield object.paidDate == null
        ? null
        : serializers.serialize(
            object.paidDate,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'waived_by';
    yield object.waivedBy == null
        ? null
        : serializers.serialize(
            object.waivedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'waived_reason';
    yield object.waivedReason == null
        ? null
        : serializers.serialize(
            object.waivedReason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'notes';
    yield object.notes == null
        ? null
        : serializers.serialize(
            object.notes,
            specifiedType: const FullType.nullable(String),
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
    if (object.libraryBorrowings != null) {
      yield r'library_borrowings';
      yield serializers.serialize(
        object.libraryBorrowings,
        specifiedType: const FullType(LibraryBorrowingResponseDto),
      );
    }
    yield r'obligation';
    yield object.obligation == null
        ? null
        : serializers.serialize(
            object.obligation,
            specifiedType: const FullType.nullable(LibraryFineObligationDto),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryFineAssessedResponseDto object, {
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
    required LibraryFineAssessedResponseDtoBuilder result,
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
        case r'borrowing_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.borrowingId = valueDes;
          break;
        case r'student_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'fine_type':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.fineType = valueDes;
          break;
        case r'amount':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amount = valueDes;
          break;
        case r'days_overdue':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.daysOverdue = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.status = valueDes;
          break;
        case r'paid_date':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.paidDate = valueDes;
          break;
        case r'waived_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.waivedBy = valueDes;
          break;
        case r'waived_reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.waivedReason = valueDes;
          break;
        case r'notes':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.notes = valueDes;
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
        case r'library_borrowings':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LibraryBorrowingResponseDto),
                  )
                  as LibraryBorrowingResponseDto;
          result.libraryBorrowings.replace(valueDes);
          break;
        case r'obligation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      LibraryFineObligationDto,
                    ),
                  )
                  as LibraryFineObligationDto?;
          if (valueDes == null) continue;
          result.obligation.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryFineAssessedResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryFineAssessedResponseDtoBuilder();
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
