//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'issue_fee_policy_invoices_dto.g.dart';

/// IssueFeePolicyInvoicesDto
///
/// Properties:
/// * [studentId] - Issue to this one student (set exactly one target).
/// * [classSectionId] - Issue to every enrolled student of this class section (set exactly one target).
@BuiltValue()
abstract class IssueFeePolicyInvoicesDto
    implements
        Built<IssueFeePolicyInvoicesDto, IssueFeePolicyInvoicesDtoBuilder> {
  /// Issue to this one student (set exactly one target).
  @BuiltValueField(wireName: r'student_id')
  String? get studentId;

  /// Issue to every enrolled student of this class section (set exactly one target).
  @BuiltValueField(wireName: r'class_section_id')
  String? get classSectionId;

  IssueFeePolicyInvoicesDto._();

  factory IssueFeePolicyInvoicesDto([
    void updates(IssueFeePolicyInvoicesDtoBuilder b),
  ]) = _$IssueFeePolicyInvoicesDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IssueFeePolicyInvoicesDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IssueFeePolicyInvoicesDto> get serializer =>
      _$IssueFeePolicyInvoicesDtoSerializer();
}

class _$IssueFeePolicyInvoicesDtoSerializer
    implements PrimitiveSerializer<IssueFeePolicyInvoicesDto> {
  @override
  final Iterable<Type> types = const [
    IssueFeePolicyInvoicesDto,
    _$IssueFeePolicyInvoicesDto,
  ];

  @override
  final String wireName = r'IssueFeePolicyInvoicesDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IssueFeePolicyInvoicesDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.studentId != null) {
      yield r'student_id';
      yield serializers.serialize(
        object.studentId,
        specifiedType: const FullType(String),
      );
    }
    if (object.classSectionId != null) {
      yield r'class_section_id';
      yield serializers.serialize(
        object.classSectionId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    IssueFeePolicyInvoicesDto object, {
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
    required IssueFeePolicyInvoicesDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'student_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.studentId = valueDes;
          break;
        case r'class_section_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.classSectionId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IssueFeePolicyInvoicesDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IssueFeePolicyInvoicesDtoBuilder();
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
