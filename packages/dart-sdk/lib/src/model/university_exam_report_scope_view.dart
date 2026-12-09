//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_exam_report_scope_view.g.dart';

/// UniversityExamReportScopeView
///
/// Properties:
/// * [tenantId]
/// * [level]
@BuiltValue()
abstract class UniversityExamReportScopeView
    implements
        Built<
          UniversityExamReportScopeView,
          UniversityExamReportScopeViewBuilder
        > {
  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'level')
  UniversityExamReportScopeViewLevelEnum get level;
  // enum levelEnum {  tenant,  };

  UniversityExamReportScopeView._();

  factory UniversityExamReportScopeView([
    void updates(UniversityExamReportScopeViewBuilder b),
  ]) = _$UniversityExamReportScopeView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityExamReportScopeViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityExamReportScopeView> get serializer =>
      _$UniversityExamReportScopeViewSerializer();
}

class _$UniversityExamReportScopeViewSerializer
    implements PrimitiveSerializer<UniversityExamReportScopeView> {
  @override
  final Iterable<Type> types = const [
    UniversityExamReportScopeView,
    _$UniversityExamReportScopeView,
  ];

  @override
  final String wireName = r'UniversityExamReportScopeView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityExamReportScopeView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'level';
    yield serializers.serialize(
      object.level,
      specifiedType: const FullType(UniversityExamReportScopeViewLevelEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityExamReportScopeView object, {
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
    required UniversityExamReportScopeViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'level':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      UniversityExamReportScopeViewLevelEnum,
                    ),
                  )
                  as UniversityExamReportScopeViewLevelEnum;
          result.level = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityExamReportScopeView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityExamReportScopeViewBuilder();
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

class UniversityExamReportScopeViewLevelEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'tenant')
  static const UniversityExamReportScopeViewLevelEnum tenant =
      _$universityExamReportScopeViewLevelEnum_tenant;

  static Serializer<UniversityExamReportScopeViewLevelEnum> get serializer =>
      _$universityExamReportScopeViewLevelEnumSerializer;

  const UniversityExamReportScopeViewLevelEnum._(String name) : super(name);

  static BuiltSet<UniversityExamReportScopeViewLevelEnum> get values =>
      _$universityExamReportScopeViewLevelEnumValues;
  static UniversityExamReportScopeViewLevelEnum valueOf(String name) =>
      _$universityExamReportScopeViewLevelEnumValueOf(name);
}
